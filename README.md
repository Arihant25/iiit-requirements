# What do you still need to graduate?

https://arihant25.github.io/iiit-requirements/

Paste your IMS transcript and this page tells you which category each of your courses counts towards and how many credits you still need in each one. It works for CSE, CSD, ECE, ECD, CND, CLD, CHD, CGD, LCD and LED at IIIT Hyderabad.

It's a static page with no server or analytics. Your transcript is read in the browser and forgotten when you close the tab.

## How courses get their category

IMS transcripts don't say which category a course was registered under. Core courses are matched by name and then by course code. Electives are guessed from the course code and the bouquet lists in the curriculum handbook, and you can click any elective to move it. If you also paste the "Category wise Credits Total" table from IMS (under Academics, My Courses), the electives are rearranged to match those totals.

## Changing the requirements

Everything is in `data.js`, and the PDFs it was copied from are in `pdfs/`. The tests check that each branch still adds up to the credit total printed in its PDF:

    node --test tests/

To run the site locally, use `python -m http.server` and open http://localhost:8000.

This isn't an official degree audit. Check with the Academic Office before relying on it. The PDFs belong to IIIT Hyderabad.
