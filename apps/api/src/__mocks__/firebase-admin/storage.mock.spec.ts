import { getStorage } from 'firebase-admin/storage';

describe('firebase-admin/storage mock', () => {
  it('provides a bucket() returning file() with save, makePublic, exists and delete', () => {
    const storage = getStorage();
    const file = storage.bucket().file('media/test.jpg');

    expect(file.save).toBeDefined();
    expect(file.makePublic).toBeDefined();
    expect(file.exists).toBeDefined();
    expect(file.delete).toBeDefined();
  });
});
