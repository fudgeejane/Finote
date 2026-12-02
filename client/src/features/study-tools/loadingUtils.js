export const MIN_STUDY_TOOL_LOADING_DURATION_MS = 2000;

export async function waitForMinimumStudyToolLoading(startedAt) {
    const remainingLoadingTime = MIN_STUDY_TOOL_LOADING_DURATION_MS - (Date.now() - startedAt);
    if (remainingLoadingTime > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remainingLoadingTime));
    }
}
