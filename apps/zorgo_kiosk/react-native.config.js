const path = require('path');

const rootNodeModules = path.resolve(__dirname, '../../node_modules');

module.exports = {
  reactNativePath: path.join(rootNodeModules, 'react-native'),
  dependencies: {
    '@stripe/stripe-terminal-react-native': {
      root: path.join(rootNodeModules, '@stripe/stripe-terminal-react-native'),
    },
  },
};

