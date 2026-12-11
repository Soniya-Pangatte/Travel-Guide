const googlePlacesProvider = require('./googlePlacesProvider');
const openTripMapProvider = require('./openTripMapProvider');
const unsplashProvider = require('./unsplashProvider');
const amadeusProvider = require('./amadeusProvider');
const { setProviderHttpClientForTest } = require('./httpUtils');

function getProviderConfigurationStatus() {
  return {
    googlePlaces: {
      configured: googlePlacesProvider.isConfigured(),
      envVars: ['GOOGLE_PLACES_API_KEY'],
    },
    openTripMap: {
      configured: openTripMapProvider.isConfigured(),
      envVars: ['OPENTRIPMAP_API_KEY'],
    },
    unsplash: {
      configured: unsplashProvider.isConfigured(),
      envVars: ['UNSPLASH_ACCESS_KEY'],
    },
    amadeus: {
      configured: amadeusProvider.isConfigured(),
      envVars: ['AMADEUS_CLIENT_ID', 'AMADEUS_CLIENT_SECRET'],
    },
    openWeather: {
      configured: Boolean(process.env.OPENWEATHER_API_KEY && process.env.OPENWEATHER_API_KEY.trim()),
      envVars: ['OPENWEATHER_API_KEY'],
    },
    openAI: {
      configured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
      envVars: ['OPENAI_API_KEY'],
    },
  };
}

module.exports = {
  googlePlacesProvider,
  openTripMapProvider,
  unsplashProvider,
  amadeusProvider,
  getProviderConfigurationStatus,
  setProviderHttpClientForTest,
};
