New-Item -ItemType Directory -Force -Path "assets\images", "supabase\functions\submit-career" | Out-Null

$newFiles = @(
    "assets\images\logo.svg",
    "supabase\migrations\20261227_career_applications.sql",
    "supabase\functions\submit-career\index.ts"
)
New-Item -ItemType Directory -Force -Path "supabase\migrations" | Out-Null
foreach ($file in $newFiles) {
    New-Item -ItemType File -Force -Path $file | Out-Null
}