module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-jest' in process.env ? '@babel/preset-env' : 'babel-preset-expo'],
  };
};
