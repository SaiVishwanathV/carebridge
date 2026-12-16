import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IFamilyMember {
  fullName: string;
  relationship: string;
  age: number;
  bloodGroup?: string;
  medicalNotes?: string;
}

export interface IPatientProfile {
  userId: Types.ObjectId;
  city: string;
  state: string;
  addressLine: string;
  postalCode: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup?: string;
  allergies: string[];
  familyMembers: IFamilyMember[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PatientProfileDocument extends IPatientProfile, Document {}

const familyMemberSchema = new Schema<IFamilyMember>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    relationship: {
      type: String,
      required: true,
      trim: true,
    },
    age: {
      type: Number,
      required: true,
      min: 0,
      max: 150,
    },
    bloodGroup: {
      type: String,
      trim: true,
    },
    medicalNotes: {
      type: String,
      trim: true,
    },
  },
  { _id: true },
);

const patientProfileSchema = new Schema<PatientProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    addressLine: {
      type: String,
      required: true,
      trim: true,
    },
    postalCode: {
      type: String,
      required: true,
      trim: true,
    },
    emergencyContactName: {
      type: String,
      required: true,
      trim: true,
    },
    emergencyContactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    bloodGroup: {
      type: String,
      trim: true,
    },
    allergies: {
      type: [String],
      default: [],
    },
    familyMembers: {
      type: [familyMemberSchema],
      default: [],
    },
  },
  {
    collection: 'patientprofiles',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const PatientProfileModel: Model<PatientProfileDocument> =
  mongoose.models.PatientProfile ||
  mongoose.model<PatientProfileDocument>('PatientProfile', patientProfileSchema);
