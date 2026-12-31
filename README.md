# What do you still need to graduate?

https://arihant25.github.io/iiit-requirements/

This page tells you which category each of your courses counts towards and how many credits you still need in each one. It works for CSE, CSD, ECE, ECD, CND, CLD, CHD, CGD, LCD and LED at IIIT Hyderabad.

You drag a bookmark from the page to your bookmarks bar and click it while you're logged in to IMS. It reads your transcript and your MY Courses pages and passes the course rows to the results page inside your browser. The code is in `bookmarklet.js`. It leaves out your name, roll number and date of birth, and it doesn't change anything in IMS. You can also copy and paste the same pages yourself.

It's a static page with no server of its own. Your courses stay in your browser and are forgotten when you close the tab. Google Analytics counts visits to the live site (see `analytics.js`), but it isn't sent any courses or grades.

## How courses get their category

Core courses are matched by name and then by course code. Projects, seminars and the thesis are recognised by name. Every other course uses the "Course Type" you registered it under, which IMS shows on the MY Courses page. Many courses can count in more than one category, so if there's no course type, or it doesn't match a category in your branch, the page asks you instead of guessing.

If IMS changes its pages, the bookmark may stop working. Fixing it means updating `bookmarklet.js`, and people who already have the bookmark will need to drag it again.

## Changing the requirements

Everything is in `data.js`, and the PDFs it was copied from are in `pdfs/`. The tests check that each branch still adds up to the credit total printed in its PDF:

    node --test tests/

When you change a script or the stylesheet, raise the `?v=` number on its link in `index.html` so that returning visitors get the new file.

To run the site locally, use `python -m http.server` and open http://localhost:8000.

This isn't an official degree audit. Check with the Academic Office before relying on it. The PDFs belong to IIIT Hyderabad.
