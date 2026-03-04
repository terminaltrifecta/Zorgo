export function nameToSlug(name: string) {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")  // remove apostrophes, special chars
        .replace(/\s+/g, "-")           // spaces to hyphens
        .trim()
}