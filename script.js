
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
