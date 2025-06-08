export function formatName(fullName: string) {
    if (!fullName) {
      throw new Error("Full name is missing");
    }
  
    const cleanedName = fullName.trim().replace(/\s+/g, " ");
    const [first, last] = cleanedName.split(" ");
  
    return {
      firstName: first.toLowerCase(),
      lastName: last.toLowerCase(),
    };
  }