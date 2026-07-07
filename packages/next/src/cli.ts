import scaffold from "./internal/scaffold/scaffold";

const [targetDir, name] = process.argv.slice(2);

if (!targetDir || !name) {
	console.error("Usage: zorgo-next <targetDir> <projectName>");
	process.exit(1);
}

scaffold(targetDir, { projectName: name }).then(() => {
	console.log(`Scaffolded ${name} into ${targetDir}`);
});
