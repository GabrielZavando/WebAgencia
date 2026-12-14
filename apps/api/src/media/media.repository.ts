import { Injectable } from '@nestjs/common';
import {
  DocumentData,
  Query,
  QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import { FirebaseService } from '../firebase/firebase.service';
import { Media } from './entities/media.entity';

export interface PaginationResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface MediaFilters {
  mime_type?: string;
  uploaded_by?: string;
}

@Injectable()
export class MediaRepository {
  private readonly collectionName = 'media';

  constructor(private readonly firebaseService: FirebaseService) {}

  async findAll(
    filters: MediaFilters,
    page: number = 1,
    limit: number = 10,
  ): Promise<PaginationResult<Media>> {
    const firestore = this.firebaseService.getFirestore();
    let query: Query<DocumentData> = firestore.collection(this.collectionName);

    if (filters.mime_type) {
      query = query.where('mime_type', '==', filters.mime_type);
    }

    if (filters.uploaded_by) {
      query = query.where('uploaded_by', '==', filters.uploaded_by);
    }

    const offset = (page - 1) * limit;

    const [snapshot, countSnapshot] = await Promise.all([
      query.orderBy('created_at', 'desc').offset(offset).limit(limit).get(),
      query.count().get(),
    ]);

    const total = (countSnapshot.data() as { count: number }).count;

    const media: Media[] = snapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      }),
    ) as Media[];

    return {
      data: media,
      total,
      page,
      limit,
    };
  }

  async findById(id: string): Promise<Media | null> {
    const firestore = this.firebaseService.getFirestore();
    const doc = await firestore.collection(this.collectionName).doc(id).get();

    if (!doc.exists) {
      return null;
    }

    return {
      id: doc.id,
      ...doc.data(),
    } as Media;
  }

  async create(id: string, mediaData: Omit<Media, 'id'>): Promise<Media> {
    const firestore = this.firebaseService.getFirestore();
    await firestore.collection(this.collectionName).doc(id).set(mediaData);

    return { id, ...mediaData };
  }

  async delete(id: string): Promise<void> {
    const firestore = this.firebaseService.getFirestore();
    await firestore.collection(this.collectionName).doc(id).delete();
  }
}
