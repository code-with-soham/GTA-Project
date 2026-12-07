param([string]$ReferenceDirectory = "reference/character")
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$registration = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot "head-registration.json") | ConvertFrom-Json
$source = [Drawing.Bitmap]::new((Resolve-Path (Join-Path $ReferenceDirectory "face-reference.jpeg")).Path)
$atlas = [Drawing.Bitmap]::new(384,256)
try {
    # V=0 is the crown, V=1 the chin. The atlas meets at the rear scalp.
    $rings = $registration.rings
    for ($v = 0; $v -lt $atlas.Height; $v++) {
        $sy = 291 + 210 * ($v + 0.5) / $atlas.Height
        $row = 0
        while ($row -lt $rings.Count-2 -and $rings[$row+1][0] -lt $sy) { $row++ }
        $a = $rings[$row]; $b = $rings[$row+1]
        $f = ($sy-$a[0]) / ($b[0]-$a[0])
        $cx = $a[1] + ($b[1]-$a[1])*$f
        $width = $a[2] + ($b[2]-$a[2])*$f
        for ($u = 0; $u -lt $atlas.Width; $u++) {
            $angle = 2*[Math]::PI*(($u+0.5)/$atlas.Width-0.5)
            $side = [Math]::Abs($angle)
            $blend = [Math]::Clamp(($side-1.33)/0.36,0,1)
            $sx = [Math]::Round($cx + [Math]::Sin($angle)*$width*0.94)
            $sample = $source.GetPixel([int]$sx,[int][Math]::Round($sy))
            # Rear hairline descends toward the nape. Add fine deterministic colour variation.
            $hairline = 367+74*[Math]::Clamp(($side-1.35)/1.45,0,1)
            $isHair = $sy -lt $hairline
            $base = if ($isHair) { $registration.hair } else { $registration.skin }
            $noise = 2*[Math]::Sin(10*$u+0.31*$v)+2*[Math]::Cos(0.56*$u-0.51*$v)
            $r = [int][Math]::Clamp(($sample.R*(1-$blend)+($base[0]+$noise)*$blend),0,255)
            $g = [int][Math]::Clamp(($sample.G*(1-$blend)+($base[1]+$noise)*$blend),0,255)
            $bColor = [int][Math]::Clamp(($sample.B*(1-$blend)+($base[2]+$noise)*$blend),0,255)
            $atlas.SetPixel($u,$v,[Drawing.Color]::FromArgb($r,$g,$bColor))
        }
    }
    $atlas.Save((Join-Path (Resolve-Path $ReferenceDirectory).Path "head-atlas.baked.jpg"),[Drawing.Imaging.ImageFormat]::Jpeg)
}
finally {
    $atlas.Dispose()
    $source.Dispose()
}
