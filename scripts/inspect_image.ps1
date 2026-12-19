Add-Type -AssemblyName System.Drawing

$pngPath = 'C:/Users/EikoMotsu/.gemini/antigravity/brain/fe15eca1-c7d2-4701-9c35-f52586272159/.user_uploaded/media_1793476527886_d20a085d.png'
$img = [System.Drawing.Bitmap]::FromFile($pngPath)

$p00 = $img.GetPixel(0, 0)
$pCenter = $img.GetPixel([int]($img.Width / 2), [int]($img.Height / 2))

Write-Host "Width: $($img.Width), Height: $($img.Height)"
Write-Host "Pixel (0,0): R=$($p00.R), G=$($p00.G), B=$($p00.B), A=$($p00.A)"
Write-Host "Pixel (center): R=$($pCenter.R), G=$($pCenter.G), B=$($pCenter.B), A=$($pCenter.A)"

$img.Dispose()

