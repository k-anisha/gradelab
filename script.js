
/* =========================================
   GRADELAB - GRADE CALCULATION ENGINE

   This file contains the mathematical logic
   used throughout the GradeLab application.

   No HTML or CSS is needed in this file.
========================================= */


/* =========================================
   SECTION 1: DATA VALIDATION
========================================= */

/**
 * Checks whether a score is a valid percentage.
 * A score must be a number between 0 and 100.
 */
function isValidScore(score) {
    return (
        typeof score === "number" &&
        Number.isFinite(score) &&
        score >= 0 &&
        score <= 100
    );
}


/**
 * Checks whether the grading categories are valid.
 *
 * Requirements:
 * - Every category has an ID and name.
 * - Every weight is positive.
 * - Every entered score is between 0 and 100.
 * - All category weights add up to 100%.
 */
function validateCategories(categories) {

    if (!Array.isArray(categories) || categories.length === 0) {
        throw new Error("A course must have at least one category.");
    }

    const ids = new Set();

    for (const category of categories) {

        if (!category.id || !category.name) {
            throw new Error("Every category needs an ID and name.");
        }

        if (ids.has(category.id)) {
            throw new Error("Category IDs must be unique.");
        }

        ids.add(category.id);

        if (
            typeof category.weight !== "number" ||
            !Number.isFinite(category.weight) ||
            category.weight <= 0 ||
            category.weight > 100
        ) {
            throw new Error(
                `Invalid weight for ${category.name}.`
            );
        }

        if (
            category.score !== null &&
            !isValidScore(category.score)
        ) {
            throw new Error(
                `Invalid score for ${category.name}.`
            );
        }
    }

    const totalWeight = categories.reduce(
        (sum, category) => sum + category.weight,
        0
    );

    if (Math.abs(totalWeight - 100) > 0.001) {
        throw new Error(
            `Category weights must total 100%. Currently: ${totalWeight}%.`
        );
    }

    return true;
}


/**
 * Validates a hypothetical score override.
 * Overrides are stored using category IDs.
 */
function validateOverrides(categories, overrides) {

    if (
        overrides === null ||
        typeof overrides !== "object" ||
        Array.isArray(overrides)
    ) {
        throw new Error("Score overrides must be an object.");
    }

    const categoryIds = new Set(
        categories.map(category => category.id)
    );

    for (const [id, score] of Object.entries(overrides)) {

        if (!categoryIds.has(id)) {
            throw new Error(`Unknown category ID: ${id}`);
        }

        if (!isValidScore(score)) {
            throw new Error(
                `Invalid hypothetical score for category ${id}.`
            );
        }
    }
}


/* =========================================
   SECTION 2: CURRENT GRADE
========================================= */

/**
 * Calculates the student's current grade.
 *
 * Only completed categories are included.
 * Their weights are normalized to sum to 100%.
 *
 * Example:
 * Homework: 95% (20% weight)
 * Midterm: 90% (30% weight)
 *
 * Current grade = (20*95 + 30*90) / 50
 *
 * Returns null if no categories have been graded.
 */
function calculateCurrentGrade(categories) {

    validateCategories(categories);

    const completed = categories.filter(
        category => category.score !== null
    );

    if (completed.length === 0) {
        return null;
    }

    const earnedWeightedPoints = completed.reduce(
        (sum, category) =>
            sum + category.weight * category.score,
        0
    );

    const completedWeight = completed.reduce(
        (sum, category) => sum + category.weight,
        0
    );

    return earnedWeightedPoints / completedWeight;
}


/* =========================================
   SECTION 3: PROJECTED FINAL GRADE
========================================= */

/**
 * Calculates a projected final course grade.
 *
 * Optional overrides allow the user to experiment
 * with hypothetical scores without changing the
 * original course data.
 *
 * Example:
 * calculateProjectedGrade(categories, {
 *     "cat-004": 95
 * });
 *
 * This temporarily treats the final exam score
 * as 95%, even if the actual score is still null.
 */
function calculateProjectedGrade(
    categories,
    overrides = {}
) {

    validateCategories(categories);
    validateOverrides(categories, overrides);

    let weightedPoints = 0;

    for (const category of categories) {

        // Use the hypothetical score if one exists.
        // Otherwise, use the actual recorded score.
        const score = Object.hasOwn(overrides, category.id)
            ? overrides[category.id]
            : category.score;

        // A projected final grade requires every
        // category to have an actual or hypothetical score.
        if (score === null) {
            return null;
        }

        weightedPoints += category.weight * score;
    }

    // Category weights are percentages, so divide by 100.
    return weightedPoints / 100;
}


/* =========================================
   SECTION 4: REQUIRED SCORE CALCULATOR
========================================= */

/**
 * Calculates the score needed on one remaining
 * assessment to achieve a desired final grade.
 *
 * Assumption:
 * All other categories must already have scores.
 *
 * Returns an object containing:
 * - status
 * - requiredScore
 * - message
 */
function calculateRequiredScore(
    categories,
    targetGrade,
    categoryId,
    extraCredit = 0
) {

    validateCategories(categories);

    if (!isValidScore(targetGrade)) {
        throw new Error("Target grade must be between 0 and 100.");
    }

    if (
        typeof extraCredit !== "number" ||
        !Number.isFinite(extraCredit) ||
        extraCredit < 0
    ) {
        throw new Error("Extra credit must be a nonnegative number.");
    }

    const targetCategory = categories.find(
        category => category.id === categoryId
    );

    if (!targetCategory) {
        throw new Error("The selected category does not exist.");
    }

    // Identify other categories that are still ungraded.
    const missingCategories = categories.filter(
        category =>
            category.id !== categoryId &&
            category.score === null
    );

    // We cannot solve for one unknown if multiple
    // categories are still missing scores.
    if (missingCategories.length > 0) {
        return {
            status: "insufficient_data",
            requiredScore: null,
            message: "Other categories still need scores.",
            missingCategories: missingCategories.map(
                category => category.name
            )
        };
    }

    // Calculate weighted points from all other categories.
    const existingPoints = categories
        .filter(category => category.id !== categoryId)
        .reduce(
            (sum, category) =>
                sum + category.weight * category.score,
            0
        );

    // Solve:
    // target = existingPoints/100
    //          + weight*x/100
    //          + extraCredit
    //
    // Rearranging:
    // x = (100*(target - extraCredit) - existingPoints)
    //     / weight

    const requiredScore = (
        100 * (targetGrade - extraCredit) - existingPoints
    ) / targetCategory.weight;

    // The target is already achieved even with zero
    // points on the remaining assessment.
    if (requiredScore <= 0) {
        return {
            status: "already_achieved",
            requiredScore: 0,
            message: "Your target is already achievable with a zero.",
            minimumScore: 0
        };
    }

    // Scores above 100% are not achievable without
    // some additional source of extra credit.
    if (requiredScore > 100) {
        return {
            status: "unattainable",
            requiredScore: requiredScore,
            message: "Your target cannot be reached with a score of 100%."
        };
    }

    return {
        status: "achievable",
        requiredScore: requiredScore,
        minimumScore: requiredScore,
        message: `You need ${requiredScore.toFixed(2)}% on ${targetCategory.name}.`
    };
}


/* =========================================
   SECTION 5: COURSE SUMMARY
========================================= */

/**
 * Combines all calculations into one summary.
 *
 * This is the function that our dashboard
 * will eventually call for each course.
 */
function calculateCourseSummary(course) {

    if (!course || typeof course !== "object") {
        throw new Error("Invalid course.");
    }

    validateCategories(course.categories);

    const extraCredit = course.extraCredit ?? 0;

    if (
        typeof extraCredit !== "number" ||
        !Number.isFinite(extraCredit) ||
        extraCredit < 0
    ) {
        throw new Error("Invalid extra credit value.");
    }

    const completedCategories = course.categories.filter(
        category => category.score !== null
    );

    const completedWeight = completedCategories.reduce(
        (sum, category) => sum + category.weight,
        0
    );

    const remainingWeight = 100 - completedWeight;

    const currentGrade = calculateCurrentGrade(
        course.categories
    );

    const projectedGrade = calculateProjectedGrade(
        course.categories
    );

    const adjustedCurrentGrade =
        currentGrade === null
            ? null
            : currentGrade + extraCredit;

    const adjustedProjectedGrade =
        projectedGrade === null
            ? null
            : projectedGrade + extraCredit;

    return {
        courseName: course.name,

        currentGrade: adjustedCurrentGrade,

        projectedGrade: adjustedProjectedGrade,

        completedWeight: completedWeight,

        remainingWeight: remainingWeight,

        completedCategories: completedCategories.length,

        totalCategories: course.categories.length,

        extraCredit: extraCredit,

        targetGrade: course.targetGrade ?? 93,

        isComplete: remainingWeight === 0
    };
}


/* =========================================
   SECTION 6: EXPORT FUNCTIONS
========================================= */

// Make the calculation engine accessible to
// the rest of the application and browser console.

window.GradeLab = {

    isValidScore,
    validateCategories,
    calculateCurrentGrade,
    calculateProjectedGrade,
    calculateRequiredScore,
    calculateCourseSummary

};

console.log("GradeLab calculation engine loaded successfully!");


// ============================================
// Course Management: Category Form
// ============================================

const categoriesList = document.getElementById("categories-list");
const weightTotal = document.getElementById("weight-total");
const weightError = document.getElementById("weight-error");

// Add one category row to the form.
function addCategoryRow(category = {}) {
    const row = document.createElement("div");
    row.className = "category-row";

    // Preserve the category ID when editing an existing course.
    row.dataset.categoryId = category.id || createId();

    row.innerHTML = `
        <div class="category-field">
            <label>Category</label>
            <input
                type="text"
                class="category-name"
                placeholder="e.g. Homework"
                required
            >
        </div>

        <div class="category-field">
            <label>Weight (%)</label>
            <input
                type="number"
                class="category-weight"
                min="0"
                max="100"
                step="any"
                placeholder="25"
                required
            >
        </div>

        <div class="category-field">
            <label>Score (%)</label>
            <input
                type="number"
                class="category-score"
                min="0"
                max="100"
                step="any"
                placeholder="Optional"
            >
        </div>

        <button
            type="button"
            class="remove-category-btn"
            aria-label="Remove category"
        >×</button>
    `;

    // Fill in values if we're editing an existing category.
    row.querySelector(".category-name").value = category.name ?? "";
    row.querySelector(".category-weight").value = category.weight ?? "";

    row.querySelector(".category-score").value =
        category.score === null || category.score === undefined
            ? ""
            : category.score;

    // Remove this category when its X button is clicked.
    row.querySelector(".remove-category-btn").addEventListener("click", () => {
        row.remove();
        updateWeightTotal();
    });

    // Recalculate the total whenever a field changes.
    row.querySelectorAll("input").forEach(input => {
        input.addEventListener("input", updateWeightTotal);
    });

    categoriesList.appendChild(row);
    updateWeightTotal();
}


// Calculate and display the sum of all category weights.
function updateWeightTotal() {
    const weightInputs = document.querySelectorAll(".category-weight");

    let total = 0;

    weightInputs.forEach(input => {
        if (input.value.trim() !== "") {
            const value = Number(input.value);

            if (Number.isFinite(value)) {
                total += value;
            }
        }
    });

    total = Math.round(total * 100) / 100;
    weightTotal.textContent = `${total}%`;

    if (Math.abs(total - 100) < 0.001) {
        weightTotal.style.color = "#397b58";
        weightError.textContent = "";
    } else {
        weightTotal.style.color = "#b44b4b";
        weightError.textContent =
            `Your category weights currently add up to ${total}%. They must add up to 100%.`;
    }
}


// Read all category fields and turn them into JavaScript objects.
function readCategoriesFromForm() {
    const rows = document.querySelectorAll(".category-row");

    return Array.from(rows).map(row => {
        const name = row.querySelector(".category-name").value.trim();
        const weightText = row.querySelector(".category-weight").value.trim();
        const scoreText = row.querySelector(".category-score").value.trim();

        return {
            id: row.dataset.categoryId,
            name,
            weight: Number(weightText),
            score: scoreText === "" ? null : Number(scoreText)
        };
    });
}


// Make sure categories are valid before saving a course.
function validateCourseForm(categories) {
    if (categories.length === 0) {
        weightError.textContent = "Add at least one grading category.";
        return false;
    }

    if (categories.some(category => !category.name)) {
        weightError.textContent = "Every category needs a name.";
        return false;
    }

    if (categories.some(category =>
        !Number.isFinite(category.weight) ||
        category.weight <= 0 ||
        category.weight > 100
    )) {
        weightError.textContent =
            "Each category must have a weight greater than 0 and no more than 100%.";
        return false;
    }

    if (categories.some(category =>
        category.score !== null && !GradeLab.isValidScore(category.score)
    )) {
        weightError.textContent =
            "Scores must be numbers between 0 and 100.";
        return false;
    }

    const total = categories.reduce(
        (sum, category) => sum + category.weight,
        0
    );

    if (Math.abs(total - 100) > 0.001) {
        weightError.textContent =
            `Your category weights add up to ${total}%. They must add up to 100%.`;
        return false;
    }

    weightError.textContent = "";
    return true;
}


// Add a new category when the button is clicked.
document.getElementById("add-category-btn").addEventListener("click", () => {
    addCategoryRow({
        name: "",
        weight: "",
        score: null
    });
});


// Helper for generating unique IDs.
function createId() {
    return window.crypto?.randomUUID?.()
        ?? `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}


function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}



// ============================================
// Course Management: Opening and Closing Modal
// ============================================

const courseModal = document.getElementById("course-modal");
const courseForm = document.getElementById("course-form");

// Open the modal to create a new course.

function openCourseModal(course = null) {
    if (!course || !Array.isArray(course.categories)) {
        course = null;
    }

    courseForm.reset();
    categoriesList.innerHTML = "";
    weightError.textContent = "";

    // Remember which course we're editing.
    editingCourseId = course ? course.id : null;

    if (course) {
        // Populate the form with existing course information.
        document.getElementById("course-name").value = course.name;
        document.getElementById("course-code-input").value = course.code;
        document.getElementById("target-grade").value = course.targetGrade;

        // Recreate all existing category rows.
        course.categories.forEach(category => {
            addCategoryRow(category);
        });

    } else {
        // Set up a blank form for a new course.
        document.getElementById("course-name").value = "";
        document.getElementById("course-code-input").value = "";
        document.getElementById("target-grade").value = "93";

        addCategoryRow({
            name: "Homework",
            weight: 100,
            score: null
        });
    }

    // Update the modal heading and submit button.
    const heading = courseModal.querySelector("h2");
    if (heading) {
        heading.textContent = course ? "Edit course" : "Add a course";
    }

    const submitButton = courseForm.querySelector('button[type="submit"]');
    submitButton.textContent = "Save course";

    courseModal.hidden = false;
    courseModal.style.display = "flex";
}


// Close the modal.
function closeCourseModal() {
    courseModal.hidden = true;
    courseModal.style.display = "none";
}

// Connect the Add Course button in the dashboard.
document.getElementById("add-course-btn").addEventListener("click", openCourseModal);

// Connect other Add Course buttons, if present.
["add-course-card", "empty-add-course-btn"].forEach(id => {
    const button = document.getElementById(id);

    if (button) {
        button.addEventListener("click", openCourseModal);
    }
});

// Connect the modal's close and cancel buttons.
document.getElementById("close-modal").addEventListener("click", closeCourseModal);
document.getElementById("cancel-modal").addEventListener("click", closeCourseModal);


// ============================================
// Course Management: Saving and Displaying
// ============================================

// Stores courses while the page is open.
// We will add permanent browser storage later.
let editingCourseId = null;
let courses = [];
const STORAGE_KEY = "gradelab-courses";
function saveCourses() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(courses));
}
function loadCourses() {
    try {
        const savedCourses = localStorage.getItem(STORAGE_KEY);

        if (!savedCourses) {
            courses = [];
            return;
        }

        const parsedCourses = JSON.parse(savedCourses);

        if (!Array.isArray(parsedCourses)) {
            throw new Error("Saved courses must be an array.");
        }

        courses = parsedCourses.filter(course => {
            try {
                if (
                    !course ||
                    typeof course.id !== "string" ||
                    typeof course.name !== "string" ||
                    typeof course.code !== "string" ||
                    !Number.isFinite(course.targetGrade) ||
                    course.targetGrade < 0 ||
                    course.targetGrade > 100 ||
                    !Number.isFinite(course.extraCredit ?? 0) ||
                    (course.extraCredit ?? 0) < 0
                ) {
                    return false;
                }

                GradeLab.calculateCourseSummary(course);
                return true;
            } catch {
                return false;
            }
        });

    } catch (error) {
        console.error("Could not load saved courses:", error);
        courses = [];
    }
}


// Save a new course when the form is submitted.
courseForm.addEventListener("submit", function (event) {
    event.preventDefault();

    // Read the basic course information.
    const name = document.getElementById("course-name").value.trim();
    const code = document.getElementById("course-code-input").value.trim();
    const targetGrade = Number(
        document.getElementById("target-grade").value
    );

    // Read the grading categories.
    const categories = readCategoriesFromForm();

    // Validate the course information.
    if (!name) {
        alert("Please enter a course name.");
        return;
    }

    if (!Number.isFinite(targetGrade) || targetGrade < 0 || targetGrade > 100) {
        alert("Target grade must be between 0 and 100.");
        return;
    }

    if (!validateCourseForm(categories)) {
        return;
    }

    // Create a course object.
    const existingCourse = courses.find(
        course => course.id === editingCourseId
    );

    const course = {
        id: editingCourseId || createId(),
        name: name,
        code: code,
        targetGrade: targetGrade,
        extraCredit: existingCourse?.extraCredit ?? 0,
        categories: categories
    };

    if (editingCourseId) {
        courses = courses.map(existing =>
            existing.id === editingCourseId ? course : existing
        );
    } else {
        courses.push(course);
    }

    editingCourseId = null;
    saveCourses();

    // Refresh the dashboard.
    renderCourses();

    // Close the modal.
    closeCourseModal();

    // Show a confirmation in the console.
    console.log("Course saved:", course);
});


// Display all courses on the dashboard.
function renderCourses() {
    const container = document.getElementById("courses-container");
    const emptyState = document.getElementById("empty-state");

    if (!container || !emptyState) {
        console.error("Could not find courses-container or empty-state in index.html.");
        return;
    }

    // Clear the existing course cards.
    container.innerHTML = "";

    // Update the dashboard's course count.
    const totalCourses = courses.length;

    const totalCoursesElement = document.getElementById("total-courses");
    const courseCountElement = document.getElementById("course-count");

    if (totalCoursesElement) {
        totalCoursesElement.textContent = totalCourses;
    }

    if (courseCountElement) {
        courseCountElement.textContent =
            `${totalCourses} ${totalCourses === 1 ? "course" : "courses"}`;
    }

    // Show the empty state if there are no courses.
    emptyState.hidden = totalCourses !== 0;

    // Calculate each course's grade.
    const summaries = courses.map(course => ({
        course: course,
        summary: GradeLab.calculateCourseSummary(course)
    }));

    // Calculate the average of courses that have at least one graded category.
    const gradedCourses = summaries.filter(
        item => item.summary.currentGrade !== null
    );

    const overallAverage = gradedCourses.length > 0
        ? gradedCourses.reduce(
            (sum, item) => sum + item.summary.currentGrade,
            0
        ) / gradedCourses.length
        : null;

    const averageElement = document.getElementById("overall-average");

    if (averageElement) {
        averageElement.textContent = overallAverage === null
            ? "—"
            : `${overallAverage.toFixed(1)}%`;
    }

    const onTarget = gradedCourses.filter(
        item => item.summary.currentGrade >= item.course.targetGrade
    ).length;

    const onTargetElement = document.getElementById("courses-on-target");

    if (onTargetElement) {
        onTargetElement.textContent = onTarget;
    }

    // Create a dashboard card for each course.
    summaries.forEach(({ course, summary }) => {
        const card = document.createElement("div");
        card.className = "course-card";

        const grade = summary.currentGrade === null
            ? "—"
            : `${summary.currentGrade.toFixed(1)}%`;

        const progress = summary.completedWeight;

        const status = summary.isComplete
            ? (summary.currentGrade >= course.targetGrade
                ? "On target"
                : "Below target")
            : "In progress";

        card.innerHTML = `
            <div class="course-card-header">
                <div class="course-symbol">
                    ${escapeHTML(course.code ? course.code.slice(0, 3).toUpperCase() : "NEW")}
                </div>
                <span class="status-badge">${status}</span>
            </div>

            <p class="course-code">${escapeHTML(course.code || "No course code")}</p>
            <h3>${escapeHTML(course.name)}</h3>

            <div class="grade-display">
                <span class="grade-value">${grade}</span>
                <span class="grade-label">Current grade</span>
            </div>

            <div class="progress-track">
                <div class="progress-fill" style="width: ${progress}%"></div>
            </div>

            <div class="course-card-footer">
                <span>${progress.toFixed(0)}% graded</span>
                <span>Target: ${course.targetGrade}%</span>
            </div>

            <div class="what-if-section">
    <h4>What if?</h4>

    <label>Choose a category</label>
    <select class="what-if-category">
        ${course.categories.map(category => `
            <option value="${escapeHTML(category.id)}">
                ${escapeHTML(category.name)}
            </option>
        `).join("")}
    </select>

    <label>Hypothetical score (%)</label>
    <input
        type="number"
        class="what-if-score"
        min="0"
        max="100"
        step="0.1"
        placeholder="e.g. 95"
    >

    <button type="button" class="what-if-button">
        Calculate projected grade
    </button>

    <p class="what-if-result"></p>
</div>

<div class="target-calculator">
    <h4>Target grade calculator</h4>

    <label>Desired final grade (%)</label>
    <input
        type="number"
        class="target-grade-input"
        min="0"
        max="100"
        step="0.1"
        value="${course.targetGrade}"
    >

    <label>Remaining category</label>
<select class="target-category">
    <option value="">Select a remaining category</option>

    ${course.categories
                .filter(category =>
                    category.score === null || category.score === undefined
                )
                .map(category => `
            <option value="${escapeHTML(category.id)}">
                ${escapeHTML(category.name)} (${category.weight}%)
            </option>
        `).join("")}
</select>

    <button type="button" class="target-calculate-button">
        Calculate required score
    </button>

    <p class="target-result"></p>
</div>
        `;


        // Add Edit and Delete buttons to the course card.
        const actions = document.createElement("div");
        actions.className = "course-actions";

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "edit-course-btn";

        editButton.addEventListener("click", () => {
            openCourseModal(course);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-course-btn";

        deleteButton.addEventListener("click", () => {
            deleteCourse(course.id);
        });

        actions.appendChild(editButton);
        actions.appendChild(deleteButton);
        card.appendChild(actions);

        const whatIfButton = card.querySelector(".what-if-button");

        whatIfButton.addEventListener("click", () => {
            const categoryId = card.querySelector(".what-if-category").value;
            const scoreInput = card.querySelector(".what-if-score");
            const result = card.querySelector(".what-if-result");

            const hypotheticalScore = Number(scoreInput.value);

            if (
                scoreInput.value === "" ||
                !GradeLab.isValidScore(hypotheticalScore)
            ) {
                result.textContent = "Please enter a score between 0 and 100.";
                return;
            }

            const projectedGrade = GradeLab.calculateProjectedGrade(
                course.categories,
                { [categoryId]: hypotheticalScore }
            );

            if (projectedGrade === null) {
                result.textContent = "Enter scores for all other categories first.";
                return;
            }

            const finalGrade = projectedGrade + (course.extraCredit || 0);

            result.textContent = `Projected final grade: ${finalGrade.toFixed(2)}%`;
        });

        const targetButton = card.querySelector(".target-calculate-button");

        targetButton.addEventListener("click", () => {
            const targetInput = card.querySelector(".target-grade-input");
            const categorySelect = card.querySelector(".target-category");
            const result = card.querySelector(".target-result");

            const targetGrade = Number(targetInput.value);
            const categoryId = categorySelect.value;

            if (
                targetInput.value === "" ||
                !GradeLab.isValidScore(targetGrade)
            ) {
                result.textContent = "Please enter a target between 0 and 100.";
                return;
            }

            if (!categoryId) {
                result.textContent = "There are no remaining categories to calculate.";
                return;
            }

            const calculation = GradeLab.calculateRequiredScore(
                course.categories,
                targetGrade,
                categoryId,
                course.extraCredit || 0
            );

            if (calculation.status === "insufficient_data") {
                result.textContent =
                    "Enter scores for these categories first: " +
                    calculation.missingCategories.join(", ");
            } else if (calculation.status === "already_achieved") {
                result.textContent =
                    "You've already achieved your target! You need 0% on this category.";
            } else if (calculation.status === "unattainable") {
                result.textContent =
                    "Unfortunately, this target isn't achievable, even with 100%.";
            } else if (calculation.status === "achievable") {
                result.textContent =
                    `You need ${calculation.requiredScore.toFixed(2)}% on this category.`;
            }
        });

        container.appendChild(card);
    });

}


function deleteCourse(courseId) {
    const course = courses.find(course => course.id === courseId);

    if (!course) return;

    const confirmed = window.confirm(
        `Are you sure you want to delete ${course.name}?`
    );

    if (!confirmed) return;

    courses = courses.filter(course => course.id !== courseId);

    saveCourses();
    renderCourses();
}
