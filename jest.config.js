module.exports = {
  preset: 'jest-expo',
  // Official mock of the native Google Sign-In module (JS logic of the library stays real).
  setupFiles: ['<rootDir>/node_modules/@react-native-google-signin/google-signin/jest/build/jest/setup.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
  testMatch: ['**/tests/unit/**/*.test.{ts,tsx}'],
  // CI runners start with an empty transform cache and instrument for coverage: the first
  // test of a screen file pays for transforming all its modules (≈1.3 s locally, several
  // times more on GitHub). 5 s (default) is too tight there.
  testTimeout: 20_000,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.types.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
    '!src/**/*.test.{ts,tsx}',
  ],
  moduleNameMapper: {
    '^react-native-reanimated$': '<rootDir>/tests/__mocks__/react-native-reanimated.js',
    '^@/core/(.*)$': '<rootDir>/src/core/$1',
    '^@/design-system$': '<rootDir>/src/design-system/index.ts',
    '^@/design-system/(.*)$': '<rootDir>/src/design-system/$1',
    '^@/features/(.*)$': '<rootDir>/src/features/$1',
    '^@/navigation/(.*)$': '<rootDir>/src/navigation/$1',
    '^@/providers/(.*)$': '<rootDir>/src/providers/$1',
  },
};
