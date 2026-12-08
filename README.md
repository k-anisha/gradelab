# GradeLab

GradeLab is a browser-based course grade simulator that helps students track their academic progress, calculate weighted grades, and plan for upcoming assessments.

## Features

- **Course management:** Create, edit, and delete courses.
- **Weighted grade calculations:** Define grading categories, assign weights, and enter scores to calculate current grades.
- **Progress tracking:** View completed grading weight and current course grades.
- **What-if analysis:** Enter hypothetical assessment scores to see how they affect your projected final grade.
- **Target grade calculator:** Calculate the score needed on a remaining assessment to reach a desired final grade.
- **Persistent storage:** Course information is saved locally in the browser using localStorage.

## Getting Started

GradeLab runs directly in your web browser. No installation, account, or backend server is required.

### Run Locally

1. Clone the repository:

   ```bash
   git clone https://github.com/k-anisha/gradelab.git
   ```

2. Navigate into the project directory:

   ```bash
   cd gradelab
   ```

3. Open `index.html` in your web browser.

Alternatively, use the VS Code Live Server extension to run the project locally.

## How to Use

1. Create a course and optionally provide its course code.
2. Add grading categories, assign each category a weight, and enter any existing scores.
3. Make sure the category weights sum to 100%.
4. View your calculated current grade and course progress.
5. Use the **What if?** simulator to experiment with hypothetical scores.
6. Use the **Target grade calculator** to determine what score you need on a remaining assessment.

## Technology Stack

- HTML
- CSS
- JavaScript
- Browser localStorage
- GitHub Pages

## Project Structure

```text
gradelab/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Data Storage

Course information is stored locally in the browser using localStorage. Data is associated with the browser and device being used; it is not synchronized across devices.

## Deployment

GradeLab is hosted using GitHub Pages.

**Live application:** https://k-anisha.github.io/gradelab

## Author

Developed as a DSC 190 project at the University of California, San Diego.