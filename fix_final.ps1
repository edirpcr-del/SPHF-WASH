$files = @("E:\SPHF-WASH\index.html", "E:\SPHF-WASH\assets\js\charts.js", "E:\SPHF-WASH\assets\js\measures.js", "E:\SPHF-WASH\README.md")
foreach ($f in $files) {
    if (Test-Path $f) {
        $c = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        # Remove 1-2 trailing spaces after em-dash/en-dash/ellipsis
        $c = $c -replace '([\u2013\u2014\u2026])[ ]{1,2}', '$1'
        # Fix remaining mojibake patterns
        $c = $c -replace '··', '·'
        $c = $c -replace 'Ã·', '÷'
        $c = $c -replace 'Ã—', '×'
        [System.IO.File]::WriteAllText($f, $c, (New-Object System.Text.UTF8Encoding $false))
        Write-Host "Cleaned: $f"
    }
}
Write-Host "DONE"
