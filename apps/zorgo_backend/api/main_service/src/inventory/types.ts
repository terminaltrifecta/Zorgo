export interface ServingSizeInitJob {
	franchiseId: number;
	componentId: number;
	componentName: string;
	ingredients: { ingredientId: number; name: string }[];
}
