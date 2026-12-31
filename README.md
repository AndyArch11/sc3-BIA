# Business Impact Assessment (BIA) - Single Page Application

This project provides a Business Impact Assessment (BIA) form in a simple Single Page Application (SPA) built using React. 

## Features

- Impact assessments start unassessed. Extended view supports multiple scenario, duration and category assessments, with severity, financial loss, currency code and loss basis. The highest assessed score determines initial criticality; manually edited targets are retained when scores change.
- Child severity selections use the parent impact colours. A child score above its matching parent category flags a review warning without changing that parent; lower scores are allowed. An assessed child with an unassessed parent also prompts review. These warnings appear in the form, report and Excel impact-assessments sheet.
- An assessed overall impact score below a specific category score (including category-specific child assessments) is flagged without changing it. The warning appears in the form, report and Excel assessment-details sheet; leaving the overall score unassessed is allowed.
- Disruption duration assessed is the number of hours the process remains disrupted when assessing the impact (for example, impacts after 4 hours versus 24 hours). It is not the predicted incident duration or time spent recovering.
- Recovery and availability targets include configurable comparisons and individual provisional/accepted statuses. The report and workbook identify manual versus default targets. Editing a target or its comparison resets its acceptance.
- Recovery actuals can each record an observation type, date, scenario and evidence. Extended view also captures approval, review, recovery service levels, staffing, workarounds, backlog and dependency sequencing.
- Availability targets capture time- or request-based measurement, window, time zone, indicator/source and exclusions. Planned downtime can be included, excluded or not assessed. Time-based downtime estimates at the target are shown in the form, process table, report and Excel export.
- Optional recurring critical periods by year, month, week and local time of day, entered in Extended view and included in the process table, report and Excel export
- An optional acceptable maintenance window by day of week and local time, entered in Extended view when planned downtime is included in the SLA
- A live overlap assessment for the maintenance window and critical periods, also included in the table, report and Excel export
- Critical-period dates use the browser's day/month order and separator, or DD-MM when the locale cannot be determined
- Exports results to an Excel spreadsheet for ongoing development
- Export and import JSON backups containing assessments, custom criticality defaults and the current unfinished entry

Downtime estimates apply only to time-based availability and assume continuous 24-hour measurement, a 365-day year and average month and quarter lengths. The estimate is the boundary at the target, not necessarily an allowance for the selected comparison, achieved availability or a contractual entitlement. Actual calendar periods, exclusions and contractual terms can change the result.
The optional measurement time zone accepts an IANA area/city recognised by the browser (for example `Australia/Sydney`), a fixed offset from `UTC-14:00` to `UTC+14:00` (for example `UTC+09:30`), or one of these fixed codes: UTC, GMT, AEST, AEDT, ACST, ACDT, ACWST, AWST, AWDT, CXT, LHST, LHDT, NFT, NFDT, NZST, NZDT, CHAST and CHADT. Codes such as AEST and AEDT represent fixed offsets and do not switch automatically. IANA `Etc/GMT` offset names use reversed signs: `Etc/GMT+10` means UTC-10:00. Ambiguous or unsupported codes such as CST require an IANA area/city or UTC offset instead. IANA zones may describe daylight-saving rules, but this field is descriptive: the app does not apply the zone or daylight-saving transitions to downtime estimates or maintenance overlap. Existing version 2 backups remain importable; previously entered unrecognised values are flagged for review before the affected assessment can be saved.
Recovery actuals are compared with the selected objective operators; missing actuals are excluded from report averages. Only one observation can be recorded for each actual per process; keep a separate history of tests and incidents. The highest actual displayed in the summary spans processes and should be interpreted with each observation's context.
Entries are held in memory: export a JSON backup before refreshing or closing the page, then import it in a later session. Import replaces the current assessments, defaults and unfinished entry after confirmation. JSON backups are unencrypted and may contain sensitive business information; store and share them securely. Complete or clear invalid number or date inputs if the browser cannot provide their values for backup.
Before downloading a valid JSON backup, the app displays a warning that it may contain sensitive data, is unencrypted and should be stored securely.
The JSON backup is a versioned application-specific format. This version uses format version 2 and does not import version 1 backups.
Maintenance-window values are retained when switching views or changing the planned-downtime answer, but are only shown in the table, report and export when planned downtime is included.
The Excel workbook includes separate assessment-details and impact-assessments sheets. The Entry Number links rows across these sheets and BIA Entries within the same workbook; it can change when entries are removed or reordered before another export. Three-letter currency codes identify amounts but are not checked against a currency registry.

The maintenance window is a continuous weekly interval from its start day/time to its end day/time. Critical year, month, week and time-of-day ranges are combined: all specified ranges must apply for a time to be critical. Date and weekday endpoints are inclusive; time intervals include the start but exclude the end. Identical maintenance start/end day and time, equal critical time endpoints, and incomplete ranges are reported as not assessed. Comparisons use recurring local calendar times, without modelling daylight-saving transitions, holidays or one-off exceptions.

## Project Structure

```
sc3-BIA
├── dist
│   ├── assets
│   │   ├── index-xxxx.css           # Compiled CSS styles
│   │   ├── index-xxxx.js            # Main application bundle
│   │   ├── vendor-xxxx.js           # Core vendor libraries bundle
│   │   ├── ExcelExport-xxxx.js      # Lazy-loaded Excel export bundle
│   │   └── rolldown-runtime-xxxx.js # Module runtime helper
│   └── index.html                   # Compiled root HTML file
│ 
├── node-modules           # supporting JavaScript libraries
│ 
├── public
│   ├── .well-known/security.txt # Security contact
│   ├── llms.txt           # Machine-readable project overview
│   └── robots.txt         # Web crawler directives
├── src
│   ├── index.jsx          # Entry point for the React application, mounts App
│   ├── index.css          # CSS styles for the React application
│   ├── App.jsx            # Main App component, imports BIAForm
│   ├── App.css            # CSS styles for the application
|   ├── App.test.jsx       # App-level rendering tests
|   ├── setupTests.js      # Vitest and Testing Library test configuration
│   └── components
│       └── BIA.css          # Stylesheets
│       └── BIAForm.jsx      # BIA SPA form
│       └── BIAInputForm.jsx # Captures BIA details
│       └── BIAIntro.jsx     # Guidance on performing a BIA
│       └── BIAReport.jsx    # BIA report
│       └── BIATable.jsx     # BIA table
│       └── ExcelExport.js   # exceljs-community workbook generator, lazy-loaded on export
│       └── biaSnapshot.js   # Versioned JSON backup validation
│       └── assessment.js    # Impact, target and planned-downtime helpers
│       └── measurementTimeZone.js # Measurement time-zone validation and guidance
|
├── index.html               # Vite root entry HTML template
├── vite.config.mjs          # Vite and Vitest configuration
├── playwright.config.js     # Playwright browser-test configuration
├── e2e/bia.e2e.js           # Browser workflow and responsive-layout tests
├── eslint.config.mjs        # ESLint flat configuration
├── .stylelintrc.json        # Stylelint configuration
├── package.json           # npm configuration file
└── README.md              # Project documentation
```

The deployment must serve `llms.txt` from the site root and `security.txt` from `/.well-known/security.txt`. Renew the security file's `Expires` date before 29 December 2027.

## Getting Started

To get started with this project, follow these steps:

### Clone the repository:
 
### `git clone https://github.com/AndyArch11/sc3-BIA.git`

change to the project directory
### `cd sc3-BIA`

### Use the dev container (recommended)

With Docker running and the VS Code Dev Containers extension installed, open the project folder and run `Dev Containers: Reopen in Container`. The container provides Node.js 24 and npm, installs dependencies with `npm ci`, and installs Chromium and its system dependencies for Playwright. System dependency installation may request sudo authorisation.

### Install dependencies

Use Node.js 24 and install the locked dependencies in the project folder:

### `npm ci`

For browser tests outside the dev container, install Chromium with `npx playwright install chromium`. On Linux, also install any missing browser system dependencies with `sudo -A env "PATH=$PATH" npx playwright install-deps chromium`.

Spreadsheet export uses `exceljs-community`, which requires Node.js 22.12 or newer; the recommended Node.js 24 also satisfies the ESLint 10 requirements. Vite resolves the browser build for the app and Vitest, while Playwright reads exported workbooks using the Node entry point. React linting uses `@eslint-react/eslint-plugin`. The lockfile overrides `archiver`'s `readdir-glob` to version 4 to use a patched `minimatch`.

The replacement React lint preset differs from `eslint-plugin-react`: it does not check for duplicate JSX props.

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the Vite development server.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the Vitest test runner.

### `npm run test:watch`

Runs Vitest in interactive watch mode for active development.

### `npm run test:e2e`

Runs the Playwright Chromium tests against an isolated local Vite server on port 4179. The port must be available.
The test server uses a separate dependency cache (`node_modules/.vite-e2e`) so it does not invalidate a running development server's optimised dependencies. The Excel dependency is pre-optimised at startup while workbook export remains lazy-loaded.

If Excel export fails with Vite's `504 Outdated Optimize Dep`, save a JSON backup before refreshing the page, then import it and retry. Restart the development server if the error persists; do not refresh unsaved assessments without a backup.

### `npm run test:e2e:ui`

Opens the Playwright interactive test UI.

### `npm run lint`

Performs a lint parse across the project.

### `npm run lint:css`

Performs a lint parse across the project's CSS files.

### `npm run build`

Builds the app for production to the `dist` folder using Vite.\
It correctly bundles React in production mode and optimises the build for the best performance.
The build process bundles the deployment package into separate chunks for faster downloads. The Excel bundle is lazy loaded at the time of requesting an Excel extract.

Vite includes only files reachable from the application entry point, so Playwright, test files and test dependencies are not bundled. Files in `public/` are copied as-is; keep tests and Playwright artifacts out of that directory. The test suite checks the production module graph and public files for these exclusions.

When making updates to the code, ensure that you update the `Version` number in `BIAForm.jsx`.

The build is minified and the filenames include hashes for cache busting.\
Your app is ready to be deployed!

If launching as an embedded SPA, configure the following entry points in the host HTML page:

```html
<!-- 1. Include CSS -->
<link rel="stylesheet" href="./assets/index-xxxx.css">

<!-- 2. Target container -->
<div id="root"></div>

<!-- 3. Entrypoint script (loads all other modules automatically) -->
<script type="module" src="./assets/index-xxxx.js"></script>
```
Or embedded as an `<iframe>` for CSS/JS isolation
```html
<iframe
	src="/path-to-app/index.html"
	width="100%"
	height="900px"
	style="border: none;">
</iframe>
```
N.B. Current Vite build generates a new hash with each build

```pwsh
npm run build

> sc3-bia@0.1.0 build
> vite build

vite v8.4.6 building client environment for production...
✓ 26 modules transformed.
computing gzip size...
dist/index.html                             0.80 kB │ gzip:   0.42 kB
dist/assets/index-dqPTFezv.css             34.43 kB │ gzip:   6.14 kB
dist/assets/rolldown-runtime-C_36Fl_j.js    0.98 kB │ gzip:   0.55 kB
dist/assets/index-DSGgFBc8.js              98.51 kB │ gzip:  19.21 kB
dist/assets/vendor-RkYf8hWl.js            217.54 kB │ gzip:  68.02 kB
dist/assets/ExcelExport-Km_I1v-p.js       934.32 kB │ gzip: 259.01 kB
```
To not have the file names being regenerated with each build, update `vite.config.mjs` with:
```js
build: {
	chunkSizeWarningLimit: 1200,
	rollupOptions: {
		output: {
			entryFileNames: 'assets/sc3-app.js',
			chunkFileNames: 'assets/[name].js',
			assetFileNames: 'assets/[name].[ext]',
		},
	},
}
```


