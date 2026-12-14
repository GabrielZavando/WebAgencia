export const getStorage = jest.fn().mockReturnValue({
  bucket: jest.fn().mockReturnValue({
    file: jest.fn().mockReturnValue({
      save: jest.fn().mockResolvedValue(undefined),
      makePublic: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue([true]),
      delete: jest.fn().mockResolvedValue(undefined),
    }),
  }),
});
export type Storage = ReturnType<typeof getStorage>;
