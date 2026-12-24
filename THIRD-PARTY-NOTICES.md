# Third-party notices

Auto VLookup (অটো ভি-লুকআপ) bundles the following third-party components. Each
is the property of its respective owners and is used under its own license.

## SheetJS (xlsx.full.min.js)
- Purpose: reads and writes Excel/CSV workbooks in the browser.
- File: `vendor/xlsx.full.min.js`
- Copyright (C) 2013-present SheetJS — https://sheetjs.com
- License: Apache License 2.0 — https://www.apache.org/licenses/LICENSE-2.0

## Microsoft Edge WebView2 SDK (desktop EXE only)
- Purpose: renders the application window in the desktop build.
- Files: `exe/sdk/Microsoft.Web.WebView2.Core.dll`,
  `exe/sdk/Microsoft.Web.WebView2.WinForms.dll`,
  `exe/sdk/loader32.dll`, `exe/sdk/loader64.dll`
- Copyright (C) Microsoft Corporation.
- Redistributable under the Microsoft Software License Terms for the
  Microsoft.Web.WebView2 package — https://www.nuget.org/packages/Microsoft.Web.WebView2/

## Kalpurush font
- Purpose: Bangla text rendering.
- File: `assets/kalpurush.ttf` (a WOFF2 subset renamed "KalpurushE" is embedded in the page).
- Developer: Md. Tanbin Islam Siyam, Avro Font Development Project (OmicronLab).
- License: SIL Open Font License, Version 1.0 — see `assets/OFL.txt`.
- Latin glyphs derive from Gentium (SIL International).

## Times New Roman
- Used only as a CSS fallback for Latin text; not bundled. Rendered from the
  user's system fonts.
