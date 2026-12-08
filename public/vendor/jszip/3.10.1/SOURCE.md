# JSZip 3.10.1 (self-hosted browser build)

- Package: jszip@3.10.1 (npm). Licence used: MIT (the package is also offered under GPL-3.0-or-later; this project uses MIT).
- File: dist/jszip.min.js from the npm tarball (unmodified)
- SHA-256: acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e
- Used only to rewrite the SpreadsheetML namespace prefix before ExcelJS reads an uploaded workbook (see public/js/import.js, normalizeOpenXml). The uploaded file itself is never changed.
