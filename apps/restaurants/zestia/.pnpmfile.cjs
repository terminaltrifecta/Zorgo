function readPackage(pkg) {
  if (pkg.name === '@terminaltrifecta/zorgo-website-core') {
    if (pkg.dependencies?.['@zorgo']) {
      delete pkg.dependencies['@zorgo'];
      pkg.dependencies['@terminaltrifecta/zorgo'] = '^1.0.0';
    }
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
