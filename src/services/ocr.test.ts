import { Image } from 'react-native';
import { manipulateAsync } from 'expo-image-manipulator';
import { recognizeText } from 'expo-mlkit-ocr';
import { recognizeReceiptText } from './ocr';

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));

jest.mock('expo-mlkit-ocr', () => ({
  recognizeText: jest.fn(),
}));

const mockedManipulate = manipulateAsync as jest.Mock;
const mockedRecognize = recognizeText as jest.Mock;

describe('recognizeReceiptText', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedRecognize.mockResolvedValue({ text: 'Total 100', blocks: [] });
  });

  it('OCRs the original image when it is already small', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, success) => success(800, 600));

    await recognizeReceiptText('file://receipt.jpg');

    expect(mockedManipulate).not.toHaveBeenCalled();
    expect(mockedRecognize).toHaveBeenCalledWith('file://receipt.jpg');
  });

  it('downscales a large portrait image by height before OCR', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, success) => success(3000, 4000));
    mockedManipulate.mockResolvedValue({ uri: 'file://resized.jpg', width: 1200, height: 1600 });

    await recognizeReceiptText('file://big-receipt.jpg');

    expect(mockedManipulate).toHaveBeenCalledWith(
      'file://big-receipt.jpg',
      [{ resize: { height: 1600 } }],
      expect.objectContaining({ compress: 0.85 })
    );
    expect(mockedRecognize).toHaveBeenCalledWith('file://resized.jpg');
  });

  it('downscales a large landscape image by width before OCR', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, success) => success(4000, 2000));
    mockedManipulate.mockResolvedValue({ uri: 'file://resized.jpg', width: 1600, height: 800 });

    await recognizeReceiptText('file://wide-receipt.jpg');

    expect(mockedManipulate).toHaveBeenCalledWith(
      'file://wide-receipt.jpg',
      [{ resize: { width: 1600 } }],
      expect.objectContaining({ compress: 0.85 })
    );
  });

  it('falls back to the original image if reading its size fails', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, _success, failure) => failure!(new Error('boom')));

    await recognizeReceiptText('file://unreadable.jpg');

    expect(mockedManipulate).not.toHaveBeenCalled();
    expect(mockedRecognize).toHaveBeenCalledWith('file://unreadable.jpg');
  });
});
