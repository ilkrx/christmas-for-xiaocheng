param(
    [string]$RepositoryName = 'christmas-for-xiaocheng',
    [string]$ProxyUrl = ''
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)

if ($ProxyUrl) {
    $env:HTTPS_PROXY = $ProxyUrl
    $env:HTTP_PROXY = $ProxyUrl
}

function Assert-Success([string]$Action) {
    if ($LASTEXITCODE -ne 0) { throw "$Action failed (exit $LASTEXITCODE)." }
}

gh auth status
Assert-Success 'GitHub CLI authentication; run gh auth login --web first'
$login = (gh api user --jq .login).Trim()
Assert-Success 'Read GitHub account'
$repository = "$login/$RepositoryName"

if (git status --porcelain) { throw 'Commit the reviewed changes before deploying.' }

gh repo view $repository --json name --jq .name 2>$null
$exists = $LASTEXITCODE -eq 0
if (-not $exists) {
    gh repo create $repository --public --description 'A pink and gold Christmas tree for Xiaocheng'
    Assert-Success 'Create repository'
}

$currentRemote = git remote get-url gift 2>$null
if ($LASTEXITCODE -eq 0) {
    if ($currentRemote -ne "https://github.com/$repository.git") { throw 'The gift remote points to another repository.' }
} else {
    git remote add gift "https://github.com/$repository.git"
    Assert-Success 'Add gift remote'
}

# The repository must have a branch before GitHub can enable Pages. Its first
# workflow also runs dependency installation and tests before reaching Pages.
git push gift HEAD:main
Assert-Success 'Push reviewed commit'

$pages = gh api "repos/$repository/pages" 2>$null
if ($LASTEXITCODE -ne 0) {
    gh api --method POST "repos/$repository/pages" -f build_type=workflow
    Assert-Success 'Enable GitHub Pages'
} else {
    gh api --method PUT "repos/$repository/pages" -f build_type=workflow
    Assert-Success 'Configure GitHub Pages'
}

Write-Output "Repository: https://github.com/$repository"
Write-Output "Website: https://$login.github.io/$RepositoryName/"
Write-Output "Check deployment: gh run list --repo $repository"
