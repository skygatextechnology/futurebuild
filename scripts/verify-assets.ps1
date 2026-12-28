# Audits referenced assets/images/*.webp files across HTML and JSON files.
$pattern = 'assets/images/[A-Za-z0-9_/-]+\.webp'
$targets = Get-ChildItem -Recurse -Include *.html,*.json,*.css,*.js |
    Where-Object { $_.FullName -notmatch '\\(node_modules|\.git)\\' }

$referenced = @()
foreach ($file in $targets) {
    $matches = [regex]::Matches((Get-Content -Raw -Path $file.FullName), $pattern)
    foreach ($m in $matches) {
        $referenced += ($m.Value -replace '/', '\')
    }
}

$unique = $referenced | Sort-Object -Unique
$missing = @()
foreach ($rel in $unique) {
    if (-not (Test-Path -Path $rel)) {
        $missing += $rel
    }
}

Write-Host "Referenced WebP assets: $($unique.Count)"
if ($missing.Count -gt 0) {
    Write-Host "Missing local image files:" -ForegroundColor Yellow
    $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
} else {
    Write-Host "All referenced WebP assets exist." -ForegroundColor Green
}