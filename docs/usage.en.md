# Using and printing worksheets

[All languages](README.md) · [Open the sample passage](https://moge.i-dz.com/editor.html?type=article) · [View sample sheets](../examples.pdf)

## Get started

Choose **English** from the language menu at the top. Switching languages changes the controls and default header, but keeps your text, custom title and pronunciation corrections. The site starts in light mode. Choose **Dark** to switch themes. Printed sheets and exported images always have a white background.

To work offline, download and extract the entire project, then open `editor.html` in your browser. Text stays on your device. Reloading resets drafts by default. Enable “Keep drafts on reload” to store text (including names), pinyin corrections, questions and settings in this tab. Switch it off to delete this page’s saved copy.

## Make four exercises from one passage

Choose **Chinese → Passage** to open “A Paper Boat After Rain,” or paste your own text. **Finish editing the text before correcting pinyin.** Changing the source recalculates readings in context and clears manual corrections for that draft.

```text
雨停了，我和爷爷沿着小河行走。
经过银行门口时，一只蓝色的纸船从桥下漂了出来。
```

| Goal | Choose | Result |
|---|---|---|
| Read aloud | Read along | Pinyin stays with each character across line breaks. Adjust text size, pinyin color and tone marks. |
| Practice pronunciation | Pinyin only | Pinyin replaces characters with known readings. Numbers and punctuation stay in place. |
| Take dictation | Grid → Cross → Write characters | Write characters in the cells under the pinyin. Choose **Write pinyin** instead to fill in the lines above the characters. |
| [Copy a passage](https://moge.i-dz.com/editor.html?type=copy) | Copywork | Add 0–3 tracing rows and 0–3 blank rows after each line. Trace the first few characters or the entire passage. Poems work too. |

Switching between these layouts keeps your corrections. For one character or word per row with repeated tracing, choose **Characters** or **Words** and enter your text there. Each exercise has its own temporary draft.

## Correct pinyin

- **One occurrence:** Click a reading in the preview. Pick a suggestion or enter `hang2`. Its tracing copies change too, but the same character elsewhere keeps its own reading.
- **Several readings:** Edit the **Pinyin** box. For example, `银行 行走` becomes `yín háng xíng zǒu`. Use one syllable per character, separated by spaces. Keep punctuation and English text intact.
- **Mark the tone once:** Use `háng` or `hang2`, not `háng2`. Type `lv4` for `lǜ`. Check names, places and context-dependent readings yourself.
- **Red warning:** Check the syllable count and punctuation. The preview keeps the last valid reading. **Reset** next to Pinyin clears all corrections for this draft.
- **Copy all:** Copies pinyin from every page using the current tone setting, without automatic line wraps. If the browser blocks clipboard access, copy the selected text manually.

## Chinese practice

- Under New characters → Select lessons, choose an older Tongbian volume (grades 1–6). Selections persist across units but reset when you switch volumes. For newer or other editions, paste one lesson per line. Combined worksheets show stroke order and original examples where the reading matches.

- [New characters](https://moge.i-dz.com/editor.html?type=lessons): Select lessons and paste one list per line without titles, or choose word lists or poems. Characters keep their first occurrence. Append new characters or replace the text, then check pinyin again. Repeat rows to fill the last page without changing the text.

- [Strokes](https://moge.i-dz.com/editor.html?type=strokes): Try 木. The first box shows the model. Trace the new stroke in each of the next four boxes. Data for 9,574 characters loads on first use. Other characters appear as models only. Keep the `vendor` folder for offline use.
- [Names](https://moge.i-dz.com/editor.html?type=names): Enter one name per line. Choose 1–10 rows per name and set tracing copies separately. Pinyin is off by default. Check surnames if you enable it.
- [Word lists](https://moge.i-dz.com/editor.html?type=grades): Each grade from 1 to 6 has two editable lists, A and B. These are original practice sets, independent of any textbook.
- [Poems](https://moge.i-dz.com/editor.html?type=poems): Pick one of 12 poems. Read with pinyin, then switch to grid practice and write characters from pinyin. Each poem and list keeps its own draft.

## Other exercises

- **Blank grid:** Choose **Chinese → Words**, click **Clear**, select **Cross** and turn off **Show pinyin**.
- **Pinyin:** Type `ni3 hao3 lv4` to get `nǐ hǎo lǜ`, or choose **From Chinese** to convert characters.
- **English:** Enter `ABC` and enable **Pair upper/lowercase** to practice `Aa Bb Cc`. In [Paragraph](https://moge.i-dz.com/editor.html?type=paragraph), set tracing and blank rows separately.
- **Numbers:** In **Groups**, separate numbers with spaces, as in `12 34 56`. **Sequence** keeps the order and line breaks you enter.

## Classroom tools

- [Excel import](https://moge.i-dz.com/excel.html): Choose Name or Words, then import an `.xlsx` or UTF-8 CSV/TSV file up to 2 MB. Select a sheet and column, skip headers, remove duplicates or append. Check the preview before confirming; this regenerates pinyin.
- [Mental math](https://moge.i-dz.com/math.html): Choose operations and a maximum value for 10–200 questions. Multiplication and exact division use the 1–9 tables. Turn off the answer key for students.
- [Pinyin](https://moge.i-dz.com/pinyin.html), [pen control](https://moge.i-dz.com/pen.html) and [blank paper](https://moge.i-dz.com/blank.html): Choose sounds, strokes or grids and adjust spacing. Turn off headers and page numbers to print only the ruling.

## Markdown math

Use the [plain Markdown editor](https://moge.i-dz.com/markdown-editor.html) for notes without math rendering. Include a table of contents and export a standalone HTML file.

Paste or import UTF-8 text in the [Markdown editor](https://moge.i-dz.com/markdown.html). Use `$x^2$` inline or `$$…$$` for a separate equation. Insert page breaks, then print or save as PDF. Save the source separately as `.md`.

Use Insert question to set answer space. Choose Student, Teacher, Workbook or Review before printing. Share the student PDF, since the source includes answers and embedded pictures. Device storage is optional under More tools. Uncheck it to delete the draft.

## Print or save a PDF

The default is A4 portrait. Other sizes are A3, A5, B5 (176 × 250 mm), 16K (184 × 260 mm), Letter and Legal. Changing size or orientation repaginates the worksheet and returns to page one.

1. In **Page setup**, choose the paper size and **Portrait** or **Landscape**. Set margins in this order: top, bottom, left, right. Allow for the printer’s nonprintable edges. Turning off **Header** hides the title, name and date. Page numbers are independent.
2. If a tracing repeat is missing, a complete copy may not fit on that row. Reduce the cell size or side margins, or turn off **Space between groups**.
3. Use PDF or PNG for sharing. PNG and SVG export only the current page. SVG does not embed local fonts. If several pages are visible, check the toolbar page number and highlighted page outline.
4. For multiple pages, click **Print / PDF** and choose **All pages**, **Current page** or **Page range**. Selecting 3–5 prepares three pages with their original numbers. Choose **All** in the browser’s print dialog to print those three pages.
5. For more than 50 pages, the first 50 are preselected. Change the range to print in batches. `Ctrl+P` prepares the entire document. Match the paper size and orientation, use 100% scale with no extra margins, and disable browser headers and footers.

**Cells too small?** Print a test page using the default A4 portrait Words template. Ten 18 mm cells should measure 180 mm across. Check “Fit to page” and printer driver scaling. Preview zoom does not affect print size.
