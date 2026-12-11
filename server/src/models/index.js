const mongoose = require('mongoose');
const { Schema } = mongoose;

const attributionSchema = new Schema({
  displayName: { type: String, trim: true, maxlength: 160 },
  url: { type: String, trim: true, maxlength: 1000 },
  provider: { type: String, trim: true, maxlength: 60 },
}, { _id: false });

const mediaItemSchema = new Schema({
  entityType: { type: String, enum: ['state', 'destination', 'hotel'], required: true },
  entityId: { type: String, trim: true, maxlength: 200 },
  provider: {
    type: String,
    enum: ['google_places', 'opentripmap', 'unsplash', 'curated_catalog', 'user_upload', 'amadeus'],
    default: 'curated_catalog',
  },
  photoReference: { type: String, trim: true, maxlength: 500 },
  imageUrl: { type: String, trim: true, maxlength: 2048 },
  attribution: { type: [attributionSchema], default: [] },
  verified: { type: Boolean, default: false },
  lastVerifiedAt: { type: Date },
}, { _id: false });

const providerIdsSchema = new Schema({
  googlePlaceId: { type: String, trim: true },
  openTripMapXid: { type: String, trim: true },
  unsplashId: { type: String, trim: true },
  amadeusHotelId: { type: String, trim: true },
}, { _id: false });

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['traveler', 'guide', 'admin'], default: 'traveler' },
  avatar: { type: String, trim: true, maxlength: 2048 },
  bio: { type: String, trim: true, maxlength: 1000 },
  phone: { type: String, trim: true, maxlength: 40 },
  preferences: { type: [String], default: [] },
  savedPlaces: [{ type: Schema.Types.ObjectId, ref: 'Place' }],
  savedHotels: [{ type: Schema.Types.ObjectId, ref: 'Hotel' }],
  savedGuides: [{ type: Schema.Types.ObjectId, ref: 'Guide' }],
  isVerified: { type: Boolean, default: false },
}, { timestamps: true });

const hotelSchema = new Schema({
  name: { type: String, required: true, trim: true },
  stateSlug: { type: String, required: true, trim: true },
  city: { type: String, trim: true },
  address: { type: String, trim: true },
  category: { type: String, trim: true },
  pricePerNight: { type: Number, min: 0 },
  pricingSource: {
    type: String,
    enum: ['live_provider', 'synced_provider', 'static_editorial', 'unavailable'],
    default: 'static_editorial',
  },
  availabilityStatus: {
    type: String,
    enum: ['available', 'limited', 'sold_out', 'unavailable'],
    default: 'unavailable',
  },
  description: { type: String, trim: true },
  amenities: [String],
  images: { type: [String], default: [] },
  media: { type: [mediaItemSchema], default: [] },
  imageAttributions: { type: [attributionSchema], default: [] },
  providerSource: { type: String, trim: true, default: 'seed' },
  providerIds: { type: providerIdsSchema, default: () => ({}) },
  dataStatus: {
    type: String,
    enum: ['live_provider', 'synced_provider', 'static_editorial', 'unavailable'],
    default: 'static_editorial',
  },
  lastFetchedAt: { type: Date },
  lastVerifiedAt: { type: Date },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
  },
  isSponsored: { type: Boolean, default: false },
  isFeatured: { type: Boolean, default: false },
}, { timestamps: true });
hotelSchema.index({ location: '2dsphere' });
hotelSchema.index({ stateSlug: 1, category: 1, pricePerNight: 1 });
hotelSchema.index({ category: 1, pricePerNight: 1 });
hotelSchema.index({ isSponsored: -1, isFeatured: -1, rating: -1 });
hotelSchema.index({ 'providerIds.googlePlaceId': 1 }, { sparse: true });
hotelSchema.index({ 'providerIds.amadeusHotelId': 1 }, { sparse: true });

const guideSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  stateSlug: { type: String, trim: true },
  city: { type: String, trim: true },
  serviceType: { type: String, trim: true },
  languages: [String],
  pricePerDay: { type: Number, min: 0 },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  isVerified: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejectionReason: { type: String, trim: true, maxlength: 400 },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
  isPremium: { type: Boolean, default: false },
  bio: { type: String, trim: true },
  profileUrl: { type: String, trim: true },
}, { timestamps: true });
guideSchema.index({ isVerified: 1, stateSlug: 1, isPremium: -1, rating: -1 });
guideSchema.index({ isVerified: 1, isPremium: -1, rating: -1 });
guideSchema.index({ status: 1, isVerified: 1, createdAt: -1 });

const placeSchema = new Schema({
  name: { type: String, required: true, trim: true },
  stateSlug: { type: String, required: true, trim: true },
  cityName: { type: String, trim: true },
  district: { type: String, trim: true },
  address: { type: String, trim: true },
  type: { type: String, trim: true },
  description: { type: String, trim: true },
  distFromCity: { type: Number, min: 0 },
  visitTime: String,
  entryFee: Schema.Types.Mixed,
  openingHours: Schema.Types.Mixed,
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  tips: [String],
  images: { type: [String], default: [] },
  media: { type: [mediaItemSchema], default: [] },
  imageAttributions: { type: [attributionSchema], default: [] },
  providerSource: { type: String, trim: true, default: 'seed' },
  providerIds: { type: providerIdsSchema, default: () => ({}) },
  mapsUrl: { type: String, trim: true },
  dataStatus: {
    type: String,
    enum: ['live_provider', 'synced_provider', 'static_editorial', 'unavailable'],
    default: 'static_editorial',
  },
  lastFetchedAt: { type: Date },
  lastVerifiedAt: { type: Date },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
  },
  featured: { type: Boolean, default: false },
  nearbyPlaces: [{ type: Schema.Types.ObjectId, ref: 'Place' }],
}, { timestamps: true });
placeSchema.index({ location: '2dsphere' });
placeSchema.index({ stateSlug: 1, featured: -1, rating: -1 });
placeSchema.index({ featured: -1, rating: -1 });
placeSchema.index({ type: 1 });
placeSchema.index({ 'providerIds.googlePlaceId': 1 }, { sparse: true });
placeSchema.index({ 'providerIds.openTripMapXid': 1 }, { sparse: true });

const stateSchema = new Schema({
  slug: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['state', 'union_territory'], default: 'state' },
  tagline: String,
  description: { type: String, trim: true },
  region: { type: String, trim: true },
  capital: String,
  popularCities: { type: [String], default: [] },
  culturalHighlights: { type: [String], default: [] },
  language: String,
  bestSeason: String,
  bestTimeSource: { type: String, trim: true },
  climate: String,
  avgBudget: Schema.Types.Mixed,
  topTags: [String],
  coordinates: Schema.Types.Mixed,
  coverImage: { type: String, trim: true },
  media: { type: [mediaItemSchema], default: [] },
  imageAttribution: { type: attributionSchema },
  providerSource: { type: String, trim: true, default: 'seed' },
  providerIds: { type: providerIdsSchema, default: () => ({}) },
  dataStatus: {
    type: String,
    enum: ['live_provider', 'synced_provider', 'static_editorial', 'unavailable'],
    default: 'static_editorial',
  },
  lastFetchedAt: { type: Date },
  lastVerifiedAt: { type: Date },
  featured: { type: Boolean, default: false },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });
stateSchema.index({ featured: -1, rating: -1 });
stateSchema.index({ region: 1 });

const itinerarySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, trim: true, maxlength: 200 },
  summary: { type: String, trim: true, maxlength: 2000 },
  origin: { type: String, trim: true, maxlength: 100 },
  states: [String],
  tripType: String,
  accommodationPreference: String,
  days: { type: Number, min: 1, max: 30 },
  people: { type: Number, min: 1, max: 50 },
  budget: Schema.Types.Mixed,
  startDate: Date,
  endDate: Date,
  dayPlans: Schema.Types.Mixed,
  costBreakdown: Schema.Types.Mixed,
  budgetAnalysis: Schema.Types.Mixed,
  groundedReferences: Schema.Types.Mixed,
  highlights: [String],
  travelTips: [String],
  packingEssentials: [String],
  bestTimeToVisit: String,
  status: { type: String, enum: ['planned', 'ongoing', 'completed'], default: 'planned' },
  isPublic: { type: Boolean, default: false },
  shareSlug: { type: String, unique: true, sparse: true },
  sharedAt: Date,
  shareViews: { type: Number, default: 0 },
  isAIGenerated: { type: Boolean, default: false },
  aiMeta: Schema.Types.Mixed,
  aiPrompt: Schema.Types.Mixed,
}, { timestamps: true });
itinerarySchema.index({ userId: 1, createdAt: -1 });
itinerarySchema.index({ userId: 1, status: 1 });

const reviewSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  targetType: { type: String, enum: ['Place', 'Hotel', 'Guide'], default: 'Place', required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 140 },
  comment: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
  photos: { type: [String], default: [] },
  status: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'approved' },
  moderationNote: { type: String, trim: true, maxlength: 400 },
  moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reportStatus: { type: String, enum: ['none', 'reported', 'resolved'], default: 'none' },
  reportedCount: { type: Number, default: 0, min: 0 },
  reports: {
    type: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true, trim: true, maxlength: 300 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: Date,
}, { timestamps: true });
reviewSchema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
reviewSchema.index({ targetType: 1, targetId: 1, status: 1, createdAt: -1 });
reviewSchema.index({ reportStatus: 1, reportedCount: -1 });

const travelPhotoSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  targetType: { type: String, enum: ['Place', 'Hotel'], default: 'Place', required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  url: { type: String, required: true, trim: true },
  filename: { type: String, required: true, trim: true },
  mimeType: { type: String, required: true },
  sizeBytes: { type: Number, required: true, min: 1 },
  caption: { type: String, trim: true, maxlength: 240 },
}, { timestamps: true });
travelPhotoSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
travelPhotoSchema.index({ userId: 1, createdAt: -1 });

const notificationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['trip_update', 'trip_shared', 'itinerary_reminder', 'weather_alert', 'review_moderation', 'guide_application'],
    required: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  link: { type: String, trim: true, maxlength: 240 },
  isRead: { type: Boolean, default: false },
  dedupeKey: { type: String, trim: true },
  meta: Schema.Types.Mixed,
}, { timestamps: true });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, dedupeKey: 1 });

const refreshTokenSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}, { timestamps: true });
refreshTokenSchema.index({ userId: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const adminAuditLogSchema = new Schema({
  adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, trim: true, maxlength: 100 },
  targetType: { type: String, required: true, trim: true, maxlength: 60 },
  targetId: { type: Schema.Types.ObjectId },
  summary: { type: String, required: true, trim: true, maxlength: 300 },
  details: Schema.Types.Mixed,
}, { timestamps: true });
adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ targetType: 1, createdAt: -1 });

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Hotel: mongoose.models.Hotel || mongoose.model('Hotel', hotelSchema),
  Guide: mongoose.models.Guide || mongoose.model('Guide', guideSchema),
  Place: mongoose.models.Place || mongoose.model('Place', placeSchema),
  State: mongoose.models.State || mongoose.model('State', stateSchema),
  Itinerary: mongoose.models.Itinerary || mongoose.model('Itinerary', itinerarySchema),
  RefreshToken: mongoose.models.RefreshToken || mongoose.model('RefreshToken', refreshTokenSchema),
  Review: mongoose.models.Review || mongoose.model('Review', reviewSchema),
  TravelPhoto: mongoose.models.TravelPhoto || mongoose.model('TravelPhoto', travelPhotoSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
  AdminAuditLog: mongoose.models.AdminAuditLog || mongoose.model('AdminAuditLog', adminAuditLogSchema),
};
