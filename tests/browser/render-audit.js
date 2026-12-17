// Observe real canvas uploads and draw calls so a successful request or a
// changing button can never stand in for an image actually reaching WebGL.
export async function auditRendering(page) {
  await page.addInitScript(() => {
    const audit = window.__renderAudit = {
      decoded: [], galleryTextures: [], samples: [], fireworkDraws: [], photoDetailsDrawn: [],
    };
    const canvasSources = new WeakMap();
    const nativeDecode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function (...args) {
      const result = await nativeDecode.apply(this, args);
      if (this.src.startsWith('blob:') && this.naturalWidth > 0) {
        audit.decoded.push({ src: this.src, width: this.naturalWidth, height: this.naturalHeight });
      }
      return result;
    };
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      const result = drawImage.call(this, source, ...args);
      if (source instanceof HTMLImageElement && source.src.startsWith('blob:')) {
        canvasSources.set(this.canvas, source.src);
        if (this.canvas.width <= 310 && this.canvas.height <= 310) {
          audit.samples.push(source.src);
        }
      }
      return result;
    };

    const proto = WebGL2RenderingContext.prototype;
    const textureSources = new WeakMap();
    const boundTextures = new Map();
    let textureUnit = 33984;
    const activeTexture = proto.activeTexture;
    proto.activeTexture = function (unit) {
      textureUnit = unit;
      return activeTexture.call(this, unit);
    };
    const bindTexture = proto.bindTexture;
    proto.bindTexture = function (target, texture) {
      boundTextures.set(textureUnit, texture);
      return bindTexture.call(this, target, texture);
    };
    for (const method of ['texImage2D', 'texSubImage2D']) {
      const original = proto[method];
      proto[method] = function (...args) {
        const result = original.apply(this, args);
        const source = args.at(-1);
        const texture = boundTextures.get(textureUnit);
        if (texture && source instanceof HTMLImageElement && source.src.startsWith('blob:')) {
          textureSources.set(texture, source.src);
        }
        if (source instanceof HTMLCanvasElement && canvasSources.has(source) && source.width > 310) {
          audit.galleryTextures.push(canvasSources.get(source));
        }
        return result;
      };
    }
    const shaderTexts = new WeakMap();
    const programShaders = new WeakMap();
    const programKinds = new WeakMap();
    const uniformOwners = new WeakMap();
    const ages = new WeakMap();
    let active;
    const shaderSource = proto.shaderSource;
    proto.shaderSource = function (shader, source) {
      shaderTexts.set(shader, source);
      return shaderSource.call(this, shader, source);
    };
    const attachShader = proto.attachShader;
    proto.attachShader = function (program, shader) {
      const texts = programShaders.get(program) || [];
      texts.push(shaderTexts.get(shader) || '');
      programShaders.set(program, texts);
      return attachShader.call(this, program, shader);
    };
    const useProgram = proto.useProgram;
    proto.useProgram = function (program) {
      active = program;
      if (program && !programKinds.has(program)) {
        const source = (programShaders.get(program) || []).join('\n');
        programKinds.set(program, source.includes('float cooling') ? 'sparks'
          : source.includes('aOpacity') && source.includes('u_detail') ? 'photo'
          : source.includes('u_image') && source.includes('float grain') ? 'detail' : 'other');
      }
      return useProgram.call(this, program);
    };
    const getUniformLocation = proto.getUniformLocation;
    proto.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'u_age') uniformOwners.set(location, program);
      return location;
    };
    const uniform1f = proto.uniform1f;
    proto.uniform1f = function (location, value) {
      if (uniformOwners.has(location)) ages.set(uniformOwners.get(location), value);
      return uniform1f.call(this, location, value);
    };
    const drawArrays = proto.drawArrays;
    proto.drawArrays = function (mode, first, count) {
      const result = drawArrays.call(this, mode, first, count);
      const kind = active && programKinds.get(active);
      if ((kind === 'sparks' || kind === 'photo') && audit.fireworkDraws.length < 30000) {
        audit.fireworkDraws.push({ kind, count, age: ages.get(active) || 0 });
      }
      return result;
    };
    const drawElements = proto.drawElements;
    proto.drawElements = function (...args) {
      const result = drawElements.apply(this, args);
      if (active && programKinds.get(active) === 'detail') {
        const source = textureSources.get(boundTextures.get(33984));
        if (source) audit.photoDetailsDrawn.push(source);
      }
      return result;
    };
  });
}
