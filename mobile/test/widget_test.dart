import 'package:flutter_test/flutter_test.dart';

import 'package:berkasku/models/types.dart';
import 'package:berkasku/utils/doc_utils.dart';

void main() {
  test('isPdfUrl detects PDF data URLs and .pdf URLs', () {
    expect(isPdfUrl('data:application/pdf;base64,JVBERi0='), isTrue);
    expect(isPdfUrl('https://example.supabase.co/storage/v1/object/sign/berkas/u/d/depan.pdf?token=abc'), isTrue);
    expect(isPdfUrl('https://example.supabase.co/storage/v1/object/sign/berkas/u/d/depan.jpg?token=abc'), isFalse);
    expect(isPdfUrl(''), isFalse);
  });

  test('maskNumber masks document number safely', () {
    expect(maskNumber(''), '—');
    expect(maskNumber('123456'), '•••• 56');
    expect(maskNumber('3310123456784821'), '3310 •••• 4821');
  });

  test('docStatus and docDisplayName work properly', () {
    const ktp = BerkasDocument(
      id: '1',
      type: 'KTP',
      ownerId: 'o1',
      category: 'Identitas',
      lifetime: true,
      createdAt: '',
      updatedAt: '',
    );
    expect(docStatus(ktp), DocStatus.lifetime);
    expect(docDisplayName(ktp), 'KTP');

    const custom = BerkasDocument(
      id: '2',
      type: 'Lainnya',
      customName: 'Sertifikat TOEFL',
      ownerId: 'o1',
      category: 'Lainnya',
      lifetime: false,
      expiresAt: '2020-01-01',
      createdAt: '',
      updatedAt: '',
    );
    expect(docStatus(custom), DocStatus.expired);
    expect(docDisplayName(custom), 'Sertifikat TOEFL');
  });
}
