import { Timestamp } from 'firebase-admin/firestore';

export interface Photo {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  oneDriveItemId: string;
  oneDrivePath: string;
  folder: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: Timestamp;
  thumbnailUrl: string;
}

export interface Admin {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin';
  addedBy: string;
  addedAt: Timestamp;
}

export interface Folder {
  path: string;
  parentPath: string;
  createdBy: string;
  createdAt: Timestamp;
}

