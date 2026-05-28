export default function deepObjectUpdate<T extends object>(
    obj: T,
    propertyPath: string[],
    newVal: unknown
): T {
    if (propertyPath.length === 0) {
        return newVal as T;
    }

    const [head, ...tail] = propertyPath;

    // updating last key in path
    if (tail.length === 0) {
        return {
            ...obj,
            [head!]: newVal
        };
    }

    // recursively update the nested object/array
    const currentValue = (obj as any)[head!];

    // array indices (check if head is a number string like "0", "1", etc.)
    if (Array.isArray(currentValue)) {
        const index = parseInt(head!, 10);
        const updatedArray = [...currentValue];
        updatedArray[index] = deepObjectUpdate(currentValue[index], tail, newVal);

        return {
            ...obj,
            [head!]: updatedArray
        };
    }

    // nested objects
    return {
        ...obj,
        [head!]: deepObjectUpdate(currentValue, tail, newVal)
    };
}