import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { AccountStatus, UserRole, VerificationStatus } from '@carebridge/shared-types';
import { connectMongoDB, disconnectMongoDB } from '../../config/database';
import { logger } from '../../common/logger';
import {
  AgencyModel,
  NurseProfileModel,
  PatientProfileModel,
  ServiceCategoryModel,
  UserDocument,
  UserModel,
} from '../../models';

const BCRYPT_ROUNDS = 12;

interface SeedCategoryInput {
  slug: string;
  name: string;
  description: string;
  basePriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
}

const SERVICE_CATEGORIES: SeedCategoryInput[] = [
  {
    slug: 'post-op-care',
    name: 'Post-Op Care',
    description:
      'Skilled surgical recovery nursing including wound dressing, drain management, vitals monitoring, and medication administration at home.',
    basePriceInr: 1200,
    minPriceInr: 800,
    maxPriceInr: 2500,
  },
  {
    slug: 'elder-care',
    name: 'Elder Care',
    description:
      'Compassionate geriatric nursing support for mobility assistance, chronic condition monitoring, medication adherence, and daily vitals.',
    basePriceInr: 900,
    minPriceInr: 650,
    maxPriceInr: 1800,
  },
  {
    slug: 'icu-home-care',
    name: 'ICU Home Care',
    description:
      'Critical-care trained nurses for ventilator support, tracheostomy care, central line management, and continuous clinical observation.',
    basePriceInr: 2200,
    minPriceInr: 1600,
    maxPriceInr: 4000,
  },
  {
    slug: 'pediatric-nursing',
    name: 'Pediatric Nursing',
    description:
      'Specialized infant and child home nursing for post-NICU transition, pediatric medication, nebulization, and developmental monitoring.',
    basePriceInr: 1300,
    minPriceInr: 900,
    maxPriceInr: 2600,
  },
  {
    slug: 'palliative-care',
    name: 'Palliative Care',
    description:
      'Holistic pain management, symptom relief, and dignified end-of-life comfort care coordinated with attending physicians.',
    basePriceInr: 1500,
    minPriceInr: 1000,
    maxPriceInr: 3000,
  },
];

async function upsertUser(params: {
  username: string;
  email: string;
  fullName: string;
  phone: string;
  password: string;
  role: UserRole;
  status?: AccountStatus;
  emailVerified?: boolean;
}): Promise<UserDocument> {
  const existing = await UserModel.findOne({ email: params.email.toLowerCase() });
  if (existing) {
    return existing;
  }

  const passwordHash = await bcrypt.hash(params.password, BCRYPT_ROUNDS);
  return UserModel.create({
    username: params.username.toLowerCase(),
    email: params.email.toLowerCase(),
    fullName: params.fullName,
    phone: params.phone,
    passwordHash,
    role: params.role,
    status: params.status ?? 'ACTIVE',
    emailVerified: params.emailVerified ?? true,
    failedLoginAttempts: 0,
    lockedUntil: null,
  });
}

async function seedServiceCategories(): Promise<Map<string, Types.ObjectId>> {
  const categoryMap = new Map<string, Types.ObjectId>();

  for (const category of SERVICE_CATEGORIES) {
    let doc = await ServiceCategoryModel.findOne({ slug: category.slug });
    if (!doc) {
      doc = await ServiceCategoryModel.create({
        ...category,
        isActive: true,
      });
    }
    categoryMap.set(category.slug, doc._id as Types.ObjectId);
  }

  return categoryMap;
}

async function ensureNurseProfile(params: {
  userId: Types.ObjectId;
  agencyId?: Types.ObjectId | null;
  isIndependent: boolean;
  registrationNumber: string;
  councilName: string;
  verificationStatus: VerificationStatus;
  verificationRemarks?: string;
  specialties: string[];
  languages: string[];
  yearsExperience: number;
  city: string;
  state: string;
  serviceRadiusKm: number;
  bio: string;
  hourlyRateInr: number;
  visitRateInr: number;
  enabledServiceIds: Types.ObjectId[];
  ratingAverage: number;
  reviewCount: number;
  isAvailable: boolean;
}): Promise<void> {
  const existing = await NurseProfileModel.findOne({ userId: params.userId });
  if (existing) {
    return;
  }

  await NurseProfileModel.create({
    ...params,
    availabilitySlots: [
      { dayOfWeek: 1, startTime: '08:00', endTime: '20:00', isActive: true },
      { dayOfWeek: 2, startTime: '08:00', endTime: '20:00', isActive: true },
      { dayOfWeek: 3, startTime: '08:00', endTime: '20:00', isActive: true },
      { dayOfWeek: 4, startTime: '08:00', endTime: '20:00', isActive: true },
      { dayOfWeek: 5, startTime: '08:00', endTime: '20:00', isActive: true },
      { dayOfWeek: 6, startTime: '09:00', endTime: '17:00', isActive: true },
    ],
  });
}

export async function seedDatabase(): Promise<void> {
  logger.info('Starting CareBridge database seed...');

  const categories = await seedServiceCategories();
  const getCategoryId = (slug: string): Types.ObjectId => {
    const id = categories.get(slug);
    if (!id) {
      throw new Error(`Missing seeded service category: ${slug}`);
    }
    return id;
  };

  // 1. Platform Admin
  await upsertUser({
    username: 'admin.carebridge',
    email: 'admin@carebridge.in',
    fullName: 'Vikramaditya Rao',
    phone: '+919800000001',
    password: 'AdminPass123!',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    emailVerified: true,
  });

  // 2. Patient + PatientProfile
  const patientUser = await upsertUser({
    username: 'ananya.sharma',
    email: 'ananya.sharma@carebridge.in',
    fullName: 'Ananya Sharma',
    phone: '+919811112233',
    password: 'PatientPass123!',
    role: 'PATIENT',
    status: 'ACTIVE',
    emailVerified: true,
  });

  const existingPatientProfile = await PatientProfileModel.findOne({ userId: patientUser._id });
  if (!existingPatientProfile) {
    await PatientProfileModel.create({
      userId: patientUser._id,
      city: 'Bengaluru',
      state: 'Karnataka',
      addressLine: '42, 12th Main Road, Indiranagar',
      postalCode: '560038',
      emergencyContactName: 'Rohan Sharma',
      emergencyContactPhone: '+919811112244',
      bloodGroup: 'O+',
      allergies: ['Penicillin'],
      familyMembers: [
        {
          fullName: 'Suresh Sharma',
          relationship: 'Father',
          age: 72,
          bloodGroup: 'B+',
          medicalNotes: 'Post-knee replacement physiotherapy and diabetes monitoring',
        },
      ],
    });
  }

  // 3. Verified Independent Nurse 1
  const priyaUser = await upsertUser({
    username: 'priya.nair',
    email: 'priya.nair@carebridge.in',
    fullName: 'Priya Nair, RN',
    phone: '+919822223344',
    password: 'NursePass123!',
    role: 'INDEPENDENT_NURSE',
    status: 'ACTIVE',
    emailVerified: true,
  });

  await ensureNurseProfile({
    userId: priyaUser._id as Types.ObjectId,
    isIndependent: true,
    registrationNumber: 'KNC-RN-2016-48291',
    councilName: 'Karnataka State Nursing Council',
    verificationStatus: 'VERIFIED',
    verificationRemarks: 'Verified active registration and ICU experience credentials.',
    specialties: ['Post-Op Care', 'ICU Home Care', 'Wound Dressing'],
    languages: ['English', 'Hindi', 'Malayalam', 'Kannada'],
    yearsExperience: 8,
    city: 'Bengaluru',
    state: 'Karnataka',
    serviceRadiusKm: 20,
    bio: 'B.Sc. Nursing graduate with 8 years of surgical ICU and post-operative home recovery experience in Bengaluru.',
    hourlyRateInr: 750,
    visitRateInr: 1400,
    enabledServiceIds: [
      getCategoryId('post-op-care'),
      getCategoryId('icu-home-care'),
      getCategoryId('elder-care'),
    ],
    ratingAverage: 4.9,
    reviewCount: 47,
    isAvailable: true,
  });

  // 4. Verified Independent Nurse 2
  const arjunUser = await upsertUser({
    username: 'arjun.mehta',
    email: 'arjun.mehta@carebridge.in',
    fullName: 'Arjun Mehta, RN',
    phone: '+919833334455',
    password: 'NursePass123!',
    role: 'INDEPENDENT_NURSE',
    status: 'ACTIVE',
    emailVerified: true,
  });

  await ensureNurseProfile({
    userId: arjunUser._id as Types.ObjectId,
    isIndependent: true,
    registrationNumber: 'MNC-RN-2018-77104',
    councilName: 'Maharashtra Nursing Council',
    verificationStatus: 'VERIFIED',
    verificationRemarks: 'Verified registration and geriatric/palliative care certification.',
    specialties: ['Elder Care', 'Palliative Care', 'Chronic Disease Management'],
    languages: ['English', 'Hindi', 'Marathi', 'Gujarati'],
    yearsExperience: 6,
    city: 'Mumbai',
    state: 'Maharashtra',
    serviceRadiusKm: 18,
    bio: 'Registered nurse specializing in long-term geriatric care, palliative comfort, and post-discharge rehabilitation.',
    hourlyRateInr: 700,
    visitRateInr: 1250,
    enabledServiceIds: [
      getCategoryId('elder-care'),
      getCategoryId('palliative-care'),
      getCategoryId('post-op-care'),
    ],
    ratingAverage: 4.8,
    reviewCount: 34,
    isAvailable: true,
  });

  // 5. Pending Verification Nurse
  const kavithaUser = await upsertUser({
    username: 'kavitha.rao',
    email: 'kavitha.rao@carebridge.in',
    fullName: 'Kavitha Rao, RN',
    phone: '+919844445566',
    password: 'NursePass123!',
    role: 'INDEPENDENT_NURSE',
    status: 'PENDING_VERIFICATION',
    emailVerified: true,
  });

  await ensureNurseProfile({
    userId: kavithaUser._id as Types.ObjectId,
    isIndependent: true,
    registrationNumber: 'TNC-RN-2021-19382',
    councilName: 'Telangana State Nurses and Midwives Council',
    verificationStatus: 'PENDING_REVIEW',
    verificationRemarks: 'Submitted council certificate; awaiting admin review.',
    specialties: ['Pediatric Nursing', 'Post-Op Care'],
    languages: ['English', 'Hindi', 'Telugu'],
    yearsExperience: 4,
    city: 'Hyderabad',
    state: 'Telangana',
    serviceRadiusKm: 15,
    bio: 'Pediatric and post-NICU home care nurse with 4 years of clinical experience.',
    hourlyRateInr: 650,
    visitRateInr: 1150,
    enabledServiceIds: [getCategoryId('pediatric-nursing'), getCategoryId('post-op-care')],
    ratingAverage: 0,
    reviewCount: 0,
    isAvailable: true,
  });

  // 6. Verified Nursing Agency + 2 Roster Nurses
  const agencyOwnerUser = await upsertUser({
    username: 'carefirst.agency',
    email: 'carefirst@carebridge.in',
    fullName: 'CareFirst Home Nursing Services',
    phone: '+919855556677',
    password: 'AgencyPass123!',
    role: 'AGENCY_OWNER',
    status: 'ACTIVE',
    emailVerified: true,
  });

  const rosterNurse1 = await upsertUser({
    username: 'meera.iyer',
    email: 'meera.iyer@carefirst.in',
    fullName: 'Meera Iyer, RN',
    phone: '+919855556688',
    password: 'NursePass123!',
    role: 'INDEPENDENT_NURSE',
    status: 'ACTIVE',
    emailVerified: true,
  });

  const rosterNurse2 = await upsertUser({
    username: 'rohit.das',
    email: 'rohit.das@carefirst.in',
    fullName: 'Rohit Das, RN',
    phone: '+919855556699',
    password: 'NursePass123!',
    role: 'INDEPENDENT_NURSE',
    status: 'ACTIVE',
    emailVerified: true,
  });

  // Earlier seeds made roster nurses AGENCY_STAFF, which gave them agency management screens.
  const rosterIds = [rosterNurse1._id, rosterNurse2._id];
  await UserModel.updateMany(
    { _id: { $in: rosterIds }, role: 'AGENCY_STAFF' },
    { $set: { role: 'INDEPENDENT_NURSE' } },
  );
  await AgencyModel.updateMany(
    { ownerUserId: agencyOwnerUser._id },
    { $pull: { staffUserIds: { $in: rosterIds } } },
  );

  let agency = await AgencyModel.findOne({ ownerUserId: agencyOwnerUser._id });
  if (!agency) {
    agency = await AgencyModel.create({
      ownerUserId: agencyOwnerUser._id,
      name: 'CareFirst Home Nursing Services',
      registrationNumber: 'KA-CLINIC-2020-00941',
      gstin: '29AABCC1234D1Z5',
      verificationStatus: 'VERIFIED',
      verificationRemarks: 'Verified clinical establishment registration and staff credentials.',
      city: 'Bengaluru',
      state: 'Karnataka',
      address: '18, 100 Feet Road, Koramangala 4th Block, Bengaluru',
      contactPhone: '+918041234567',
      contactEmail: 'carefirst@carebridge.in',
      specialties: ['ICU Home Care', 'Post-Op Care', 'Elder Care', 'Palliative Care'],
      enabledServiceIds: [
        getCategoryId('post-op-care'),
        getCategoryId('elder-care'),
        getCategoryId('icu-home-care'),
        getCategoryId('palliative-care'),
      ],
      staffUserIds: [],
      startingRateInr: 950,
      ratingAverage: 4.8,
      reviewCount: 62,
    });
  }

  await ensureNurseProfile({
    userId: rosterNurse1._id as Types.ObjectId,
    agencyId: agency._id as Types.ObjectId,
    isIndependent: false,
    registrationNumber: 'KNC-RN-2017-55210',
    councilName: 'Karnataka State Nursing Council',
    verificationStatus: 'VERIFIED',
    verificationRemarks: 'Verified under CareFirst Home Nursing Services roster.',
    specialties: ['ICU Home Care', 'Post-Op Care'],
    languages: ['English', 'Hindi', 'Tamil', 'Kannada'],
    yearsExperience: 7,
    city: 'Bengaluru',
    state: 'Karnataka',
    serviceRadiusKm: 25,
    bio: 'Critical care nurse affiliated with CareFirst Home Nursing Services.',
    hourlyRateInr: 800,
    visitRateInr: 1500,
    enabledServiceIds: [getCategoryId('icu-home-care'), getCategoryId('post-op-care')],
    ratingAverage: 4.8,
    reviewCount: 28,
    isAvailable: true,
  });

  await ensureNurseProfile({
    userId: rosterNurse2._id as Types.ObjectId,
    agencyId: agency._id as Types.ObjectId,
    isIndependent: false,
    registrationNumber: 'KNC-RN-2019-61903',
    councilName: 'Karnataka State Nursing Council',
    verificationStatus: 'VERIFIED',
    verificationRemarks: 'Verified under CareFirst Home Nursing Services roster.',
    specialties: ['Elder Care', 'Palliative Care'],
    languages: ['English', 'Hindi', 'Bengali', 'Kannada'],
    yearsExperience: 5,
    city: 'Bengaluru',
    state: 'Karnataka',
    serviceRadiusKm: 25,
    bio: 'Geriatric and palliative care nurse affiliated with CareFirst Home Nursing Services.',
    hourlyRateInr: 650,
    visitRateInr: 1150,
    enabledServiceIds: [getCategoryId('elder-care'), getCategoryId('palliative-care')],
    ratingAverage: 4.7,
    reviewCount: 19,
    isAvailable: true,
  });

  logger.info('CareBridge database seed completed successfully.');
}

if (require.main === module) {
  connectMongoDB()
    .then(() => seedDatabase())
    .then(() => disconnectMongoDB())
    .then(() => {
      process.exit(0);
    })
    .catch((err: unknown) => {
      logger.error({ err }, 'Database seed failed');
      process.exit(1);
    });
}
