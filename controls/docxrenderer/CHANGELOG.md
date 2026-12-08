# Changelog

## [Unreleased]

## 35.2.17 (2026-12-08)

### DocumentEditor

#### Bug Fixes

-`#I889224` - Fixed an issue where the text box layout was rendered incorrectly on the first page in Document Editor.
-`#I892798` - Resolved an issue where table cell alignment was not preserved when pasting content into Microsoft Word.
-`#I893194` - Fixed a script error that occurred when pasting content after disabling Editor History in Document Editor.
-`#I893171` - Resolved an issue where the status bar updated the page count and page number on every keystroke causing unnecessary DOM rewrites.
-`#I891844` - Fixed an issue where deletion failed in an editable region located at the beginning of a protected document.
-`#I892820` - Resolved an issue where numbered list formatting was not preserved when copying content from Document Editor and pasting it into Microsoft Word.
-`#I893175` - Fixed an issue where content did not move to the previous page when pressing Backspace.
-`#I893067` - Resolved an issue where pasting SFDT content into a bulleted list removed the target bullet item.
-`#I893249` - Fixed an issue where pasting all content from a Word document displayed raw SFDT text.
-`#I894280` - Resolved a script error that occurred while selecting text using a drag gesture in mobile view.
-`#I894700` - Fixed layout issues that occurred in the exported document.
