# Pre-launch audit for Future Build Construction (Windows 11 PowerShell)
Write-Host "=== Future Build Construction — Pre-Launch Audit ===" -ForegroundColor Cyan

$requiredFiles = @(
    "index.html",
    "news.html",
    "careers.html",
    "resources.html",
    "clients.html",
    "privacy.html",
    "terms.html",
    "404.html",
    "_headers",
    "_redirects",
    "robots.txt",
    "sitemap.xml",
    "DEPLOYMENT.md",
    "assets\images\logo.svg",
    "admin\index.html",
    "css\variables.css",
    "css\style.css",
    "css\rtl.css",
    "css\admin.css",
    "js\config.js",
    "js\i18n.js",
    "js\main.js",
    "js\news.js",
    "js\quotation.js",
    "js\supabase-client.js",
    "js\admin.js",
    "data\en.json",
    "data\ar.json",
    "data\news.json",
    "supabase\schema.sql",
    "supabase\seed-admin.sql",
    "supabase\storage.sql",
    "supabase\migrations\20261227_career_applications.sql",
    "supabase\functions\submit-quotation\index.ts",
    "supabase\functions\submit-career\index.ts",
    "scripts\verify-assets.ps1",
    "scripts\audit-project.ps1"
)

$missingFiles = $requiredFiles | Where-Object { -not (Test-Path -Path $_) }
if ($missingFiles.Count -gt 0) {
    Write-Host "[FAIL] Missing required files:" -ForegroundColor Red
    $missingFiles | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
} else {
    Write-Host "[PASS] All $($requiredFiles.Count) audited project files exist." -ForegroundColor Green
}

$frontendFiles = Get-ChildItem -Recurse -Include *.html,*.js,*.css,*.json -Path js,admin -ErrorAction SilentlyContinue
$secretHits = @()
foreach ($f in $frontendFiles) {
    $content = Get-Content -Raw -Path $f.FullName
    if ($content -match 'service_role|RESEND_API_KEY|SUPABASE_SERVICE_ROLE_KEY') {
        $secretHits += $f.FullName
    }
}
if ($secretHits.Count -gt 0) {
    Write-Host "[FAIL] Potential server secret reference in frontend files:" -ForegroundColor Red
    $secretHits | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
} else {
    Write-Host "[PASS] No server secrets found in js/ or admin/." -ForegroundColor Green
}

$placeholderHits = Select-String -Path (Get-ChildItem -Recurse -Include *.html,*.js,*.json,*.xml,*.txt -Exclude audit-project.ps1 | Where-Object { $_.FullName -notmatch '\\(\.git|node_modules)\\' }) -Pattern "example\.com|futurebuild-demo\.ae|\+971 50 000 0000" -ErrorAction SilentlyContinue
if ($placeholderHits) {
    Write-Host "[WARN] Placeholder contact/domain strings still present ($($placeholderHits.Count) matches):" -ForegroundColor Yellow
    $placeholderHits | Select-Object -First 15 | ForEach-Object { Write-Host "  $($_.Path):$($_.LineNumber)" -ForegroundColor Yellow }
} else {
    Write-Host "[PASS] No placeholder contact/domain strings remaining." -ForegroundColor Green
}

Write-Host "=== Audit Complete ===" -ForegroundColor Cyan