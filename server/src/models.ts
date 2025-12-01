import mongoose, { Schema, Document } from 'mongoose';
import { uid } from './utils';

// User
export interface IUser extends Document<string> {
    _id: string; // We use string IDs (uuids)
    email: string;
    name?: string;
    provider?: string;
    created_at: Date;
}

const UserSchema = new Schema<IUser>({
    _id: { type: String, default: uid },
    email: { type: String, required: true, unique: true },
    name: { type: String },
    provider: { type: String },
    created_at: { type: Date, default: Date.now }
});

// Session
export interface ISession extends Document<string> {
    _id: string;
    user_id: string;
    created_at: Date;
}

const SessionSchema = new Schema<ISession>({
    _id: { type: String, default: uid },
    user_id: { type: String, required: true, ref: 'User' },
    created_at: { type: Date, default: Date.now }
});

// Email Token
export interface IEmailToken extends Document<string> {
    _id: string; // user_id
    provider: string;
    access_token: string;
    refresh_token?: string;
    expiry_date?: number;
    scope?: string;
    token_type?: string;
}

const EmailTokenSchema = new Schema<IEmailToken>({
    _id: { type: String, required: true, ref: 'User' }, // user_id is the PK
    provider: { type: String, required: true },
    access_token: { type: String, required: true },
    refresh_token: { type: String },
    expiry_date: { type: Number },
    scope: { type: String },
    token_type: { type: String }
});

// Resume
export interface IResume extends Document<string> {
    _id: string;
    user_id: string;
    original_filename?: string;
    mime_type?: string;
    path: string;
    text_content?: string;
    created_at: Date;
}

const ResumeSchema = new Schema<IResume>({
    _id: { type: String, default: uid },
    user_id: { type: String, required: true, ref: 'User' },
    original_filename: { type: String },
    mime_type: { type: String },
    path: { type: String, required: true },
    text_content: { type: String },
    created_at: { type: Date, default: Date.now }
});

// Job Post
export interface IJobPost extends Document<string> {
    _id: string;
    user_id: string;
    source: string;
    url?: string;
    title?: string;
    company?: string;
    location?: string;
    contact_email?: string;
    raw_text?: string;
    requirements_json?: string;
    created_at: Date;
}

const JobPostSchema = new Schema<IJobPost>({
    _id: { type: String, default: uid },
    user_id: { type: String, required: true, ref: 'User' },
    source: { type: String, required: true },
    url: { type: String },
    title: { type: String },
    company: { type: String },
    location: { type: String },
    contact_email: { type: String },
    raw_text: { type: String },
    requirements_json: { type: String },
    created_at: { type: Date, default: Date.now }
});

// Application
export interface IApplication extends Document<string> {
    _id: string;
    user_id: string;
    job_post_id: string;
    resume_id?: string;
    cover_letter?: string;
    sent_via?: string;
    status: string;
    created_at: Date;
}

const ApplicationSchema = new Schema<IApplication>({
    _id: { type: String, default: uid },
    user_id: { type: String, required: true, ref: 'User' },
    job_post_id: { type: String, required: true, ref: 'JobPost' },
    resume_id: { type: String, ref: 'Resume' },
    cover_letter: { type: String },
    sent_via: { type: String },
    status: { type: String, default: 'sent' },
    created_at: { type: Date, default: Date.now }
});

// Draft
export interface IDraft extends Document<string> {
    _id: string;
    user_id: string;
    job_post_id?: string;
    title: string;
    to_email?: string;
    style: string;
    cover_letter?: string;
    gmail_draft_id?: string;
    created_at: Date;
    updated_at: Date;
}

const DraftSchema = new Schema<IDraft>({
    _id: { type: String, default: uid },
    user_id: { type: String, required: true, ref: 'User' },
    job_post_id: { type: String, ref: 'JobPost' },
    title: { type: String, required: true },
    to_email: { type: String },
    style: { type: String, default: 'formal' },
    cover_letter: { type: String },
    gmail_draft_id: { type: String },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

// Pre-save hook to update updated_at
DraftSchema.pre('save', function (next: (err?: Error) => void) {
    this.updated_at = new Date();
    next();
});

export const User = mongoose.model<IUser>('User', UserSchema);
export const Session = mongoose.model<ISession>('Session', SessionSchema);
export const EmailToken = mongoose.model<IEmailToken>('EmailToken', EmailTokenSchema);
export const Resume = mongoose.model<IResume>('Resume', ResumeSchema);
export const JobPost = mongoose.model<IJobPost>('JobPost', JobPostSchema);
export const Application = mongoose.model<IApplication>('Application', ApplicationSchema);
export const Draft = mongoose.model<IDraft>('Draft', DraftSchema);
