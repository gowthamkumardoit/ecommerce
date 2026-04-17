import 'dart:io';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:image_picker/image_picker.dart';

import '../../app/theme.dart';
import '../../data/providers.dart';

class WriteReviewPage extends ConsumerStatefulWidget {
  const WriteReviewPage({
    super.key,
    required this.productId,
    required this.productName,
  });

  final String productId;
  final String productName;

  @override
  ConsumerState<WriteReviewPage> createState() => _WriteReviewPageState();
}

class _WriteReviewPageState extends ConsumerState<WriteReviewPage>
    with SingleTickerProviderStateMixin {
  final _commentController = TextEditingController();
  final _formKey = GlobalKey<FormState>();
  int _rating = 0;
  final List<XFile> _images = [];
  bool _submitting = false;
  late final AnimationController _starAnimController;

  static const int _maxImages = 3;
  static const int _maxCommentLength = 500;
  static const int _minCommentLength = 10;

  @override
  void initState() {
    super.initState();
    _starAnimController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
  }

  @override
  void dispose() {
    _commentController.dispose();
    _starAnimController.dispose();
    super.dispose();
  }

  Future<void> _pickImages() async {
    if (_images.length >= _maxImages) return;
    final picker = ImagePicker();
    final picked = await picker.pickMultiImage(
      imageQuality: 80,
      maxWidth: 1200,
    );
    if (picked.isNotEmpty) {
      setState(() {
        final remaining = _maxImages - _images.length;
        _images.addAll(picked.take(remaining));
      });
    }
  }

  void _removeImage(int index) {
    setState(() => _images.removeAt(index));
  }

  void _setRating(int star) {
    setState(() => _rating = star);
    _starAnimController.forward(from: 0);
  }

  Future<List<String>> _uploadImages(String userId) async {
    final urls = <String>[];
    for (int i = 0; i < _images.length; i++) {
      final file = File(_images[i].path);
      final ext = _images[i].name.split('.').last;
      final storageRef = FirebaseStorage.instance
          .ref('reviews/${widget.productId}/$userId/${DateTime.now().millisecondsSinceEpoch}_$i.$ext');
      final uploadTask = await storageRef.putFile(file);
      final url = await uploadTask.ref.getDownloadURL();
      urls.add(url);
    }
    return urls;
  }

  Future<void> _submit() async {
    // Validate rating
    if (_rating == 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          backgroundColor: kError,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(kRadiusMd)),
          content: const Row(
            children: [
              Icon(Icons.error_outline, color: Colors.white, size: 18),
              SizedBox(width: 10),
              Text('Please select a star rating'),
            ],
          ),
        ),
      );
      return;
    }

    if (!_formKey.currentState!.validate()) return;

    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            behavior: SnackBarBehavior.floating,
            backgroundColor: kError,
            margin: const EdgeInsets.all(16),
            shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(kRadiusMd)),
            content: const Row(
              children: [
                Icon(Icons.error_outline, color: Colors.white, size: 18),
                SizedBox(width: 10),
                Text('Please sign in to write a review'),
              ],
            ),
          ),
        );
      }
      return;
    }

    setState(() => _submitting = true);

    try {
      // Upload images if any
      List<String> imageUrls = [];
      if (_images.isNotEmpty) {
        imageUrls = await _uploadImages(auth.uid);
      }

      // Submit review to Firestore
      await FirebaseFirestore.instance.collection('reviews').add({
        'productId': widget.productId,
        'userId': auth.uid,
        'userName': auth.displayName ?? 'Anonymous',
        'rating': _rating,
        'comment': _commentController.text.trim(),
        'images': imageUrls,
        'createdAt': FieldValue.serverTimestamp(),
      });

      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          backgroundColor: kPrimary,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(kRadiusMd)),
          content: const Row(
            children: [
              Icon(Icons.check_circle_outline, color: Colors.white, size: 18),
              SizedBox(width: 10),
              Text('Review submitted successfully!'),
            ],
          ),
          duration: const Duration(seconds: 2),
        ),
      );

      context.pop();
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          backgroundColor: kError,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(kRadiusMd)),
          content: Row(
            children: [
              const Icon(Icons.error_outline, color: Colors.white, size: 18),
              const SizedBox(width: 10),
              Expanded(child: Text('Failed to submit review: $e')),
            ],
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: kTextPrimary, size: 20),
          onPressed: () => context.pop(),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Write a Review',
              style: GoogleFonts.playfairDisplay(
                color: kPrimary,
                fontWeight: FontWeight.w700,
                fontSize: 20,
              ),
            ),
            Text(
              widget.productName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: GoogleFonts.poppins(
                color: kTextSecondary,
                fontSize: 12,
                fontWeight: FontWeight.w400,
              ),
            ),
          ],
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Rating section
              _buildRatingSection(),
              const SizedBox(height: 28),

              // Comment section
              _buildCommentSection(),
              const SizedBox(height: 28),

              // Image picker section
              _buildImageSection(),
              const SizedBox(height: 36),

              // Submit button
              _buildSubmitButton(),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRatingSection() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        border: Border.all(color: kBorderSoft),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        children: [
          Text(
            'How would you rate this product?',
            style: GoogleFonts.poppins(
              color: kTextPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(5, (index) {
              final star = index + 1;
              final isSelected = star <= _rating;
              return GestureDetector(
                onTap: () => _setRating(star),
                child: AnimatedBuilder(
                  animation: _starAnimController,
                  starIndex: index,
                  isSelected: isSelected,
                  rating: _rating,
                ),
              );
            }),
          ),
          const SizedBox(height: 12),
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 200),
            child: Text(
              _ratingLabel(_rating),
              key: ValueKey(_rating),
              style: GoogleFonts.poppins(
                color: _rating > 0 ? kSecondary : kTextSecondary,
                fontSize: 13,
                fontWeight: _rating > 0 ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _ratingLabel(int rating) {
    switch (rating) {
      case 1:
        return 'Poor';
      case 2:
        return 'Fair';
      case 3:
        return 'Good';
      case 4:
        return 'Very Good';
      case 5:
        return 'Excellent';
      default:
        return 'Tap a star to rate';
    }
  }

  Widget _buildCommentSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        border: Border.all(color: kBorderSoft),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Share your thoughts',
            style: GoogleFonts.poppins(
              color: kTextPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Tell others what you liked or disliked about this product',
            style: GoogleFonts.poppins(
              color: kTextSecondary,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _commentController,
            maxLines: 5,
            maxLength: _maxCommentLength,
            style: GoogleFonts.poppins(
              fontSize: 14,
              color: kTextPrimary,
              height: 1.5,
            ),
            decoration: InputDecoration(
              hintText: 'Write your review here...',
              hintStyle: GoogleFonts.poppins(
                color: kBorder,
                fontSize: 14,
              ),
              filled: true,
              fillColor: kSurface,
              contentPadding: const EdgeInsets.all(16),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(kRadiusSm),
                borderSide: const BorderSide(color: kBorderSoft),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(kRadiusSm),
                borderSide: const BorderSide(color: kBorderSoft),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(kRadiusSm),
                borderSide: const BorderSide(color: kPrimary, width: 1.5),
              ),
              errorBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(kRadiusSm),
                borderSide: const BorderSide(color: kError),
              ),
              counterStyle: GoogleFonts.poppins(
                color: kTextSecondary,
                fontSize: 11,
              ),
            ),
            validator: (value) {
              if (value == null || value.trim().isEmpty) {
                return 'Please write a review';
              }
              if (value.trim().length < _minCommentLength) {
                return 'Review must be at least $_minCommentLength characters';
              }
              return null;
            },
          ),
        ],
      ),
    );
  }

  Widget _buildImageSection() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        border: Border.all(color: kBorderSoft),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                'Add Photos',
                style: GoogleFonts.poppins(
                  color: kTextPrimary,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '(optional)',
                style: GoogleFonts.poppins(
                  color: kTextSecondary,
                  fontSize: 12,
                ),
              ),
              const Spacer(),
              Text(
                '${_images.length}/$_maxImages',
                style: GoogleFonts.poppins(
                  color: kTextSecondary,
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 100,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                // Existing image thumbnails
                ..._images.asMap().entries.map((entry) {
                  return Padding(
                    padding: const EdgeInsets.only(right: 10),
                    child: _ImageThumbnail(
                      file: File(entry.value.path),
                      onRemove: () => _removeImage(entry.key),
                    ),
                  );
                }),
                // Add button
                if (_images.length < _maxImages)
                  GestureDetector(
                    onTap: _pickImages,
                    child: Container(
                      width: 100,
                      height: 100,
                      decoration: BoxDecoration(
                        color: kSurface,
                        borderRadius: BorderRadius.circular(kRadiusSm),
                        border: Border.all(
                          color: kBorder,
                          style: BorderStyle.solid,
                          width: 1.5,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.add_photo_alternate_outlined,
                              color: kPrimary, size: 28),
                          const SizedBox(height: 4),
                          Text(
                            'Add',
                            style: GoogleFonts.poppins(
                              color: kPrimary,
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubmitButton() {
    return SizedBox(
      width: double.infinity,
      height: 52,
      child: ElevatedButton(
        onPressed: _submitting ? null : _submit,
        style: ElevatedButton.styleFrom(
          backgroundColor: kPrimary,
          foregroundColor: Colors.white,
          disabledBackgroundColor: kPrimary.withValues(alpha: 0.6),
          disabledForegroundColor: Colors.white70,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(kRadiusFull),
          ),
          elevation: 0,
        ),
        child: _submitting
            ? Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    _images.isNotEmpty
                        ? 'Uploading photos & submitting...'
                        : 'Submitting review...',
                    style: GoogleFonts.poppins(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              )
            : Text(
                'Submit Review',
                style: GoogleFonts.poppins(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.3,
                ),
              ),
      ),
    );
  }
}

/// Animated star widget that scales up when selected.
class AnimatedBuilder extends StatelessWidget {
  const AnimatedBuilder({
    super.key,
    required this.animation,
    required this.starIndex,
    required this.isSelected,
    required this.rating,
  });

  final Animation<double> animation;
  final int starIndex;
  final bool isSelected;
  final int rating;

  @override
  Widget build(BuildContext context) {
    return AnimatedScale(
      scale: isSelected ? 1.0 : 0.85,
      duration: const Duration(milliseconds: 200),
      curve: Curves.elasticOut,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
          child: Icon(
            isSelected ? Icons.star_rounded : Icons.star_outline_rounded,
            size: 40,
            color: isSelected ? kSecondary : kBorder,
          ),
        ),
      ),
    );
  }
}

/// Image thumbnail with remove button overlay.
class _ImageThumbnail extends StatelessWidget {
  const _ImageThumbnail({required this.file, required this.onRemove});

  final File file;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(kRadiusSm),
          child: Image.file(
            file,
            width: 100,
            height: 100,
            fit: BoxFit.cover,
          ),
        ),
        Positioned(
          top: 4,
          right: 4,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: Colors.black.withValues(alpha: 0.6),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.close,
                size: 14,
                color: Colors.white,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
