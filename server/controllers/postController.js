import mongoose from 'mongoose';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Comment from '../models/Comment.js';
import { broadcastNewPost, broadcastPostLikeUpdate, notifyUser } from '../socket/socketHandler.js';

// Pre-seeded posts for fallback offline mode if MongoDB Atlas is not yet connected
const fallbackPosts = [
  {
    _id: '65f000000000000000000101',
    title: 'Chinh phục Mã Pí Lèng - 3 ngày 2 đêm săn mây Hà Giang',
    content: 'Chuyến đi Hà Giang mùa tam giác mạch thật tuyệt vời! Đèo Mã Pí Lèng hùng vĩ với dòng sông Nho Quế xanh như ngọc bích. Đường cua tay áo khá dốc nhưng cảnh đẹp mê mẩn lòng người. #hagiang #mapileng #travel #vietnam',
    images: [
      'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Hà Giang',
    coordinates: { lat: 22.8233, lng: 104.9839 },
    travelDate: new Date('2026-10-15'),
    cost: 3200000,
    visibility: 'public',
    author: {
      _id: '65f000000000000000000002',
      name: 'Hoàng Nam',
      username: 'hoangnam_traveler',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
      role: 'member'
    },
    likes: [],
    hashtags: ['hagiang', 'mapileng', 'travel', 'vietnam'],
    commentsCount: 2,
    createdAt: new Date('2026-10-15T08:00:00Z')
  },
  {
    _id: '65f000000000000000000102',
    title: 'Phú Quốc hoàng hôn bãi Sao - Biển xanh cát trắng',
    content: 'Hoàng hôn Phú Quốc chưa bao giờ làm mình thất vọng. Biển trong vắt nhìn thấy cả sao biển, chiều ngồi nghe acoustic ngắm mặt trời lặn thì tuyệt vời! #phuquoc #baisao #beach #sunset',
    images: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Phú Quốc',
    coordinates: { lat: 10.2899, lng: 103.9840 },
    travelDate: new Date('2026-09-20'),
    cost: 5800000,
    visibility: 'public',
    author: {
      _id: '65f000000000000000000003',
      name: 'Khánh Linh',
      username: 'khanhlinh_wander',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
      role: 'member'
    },
    likes: [],
    hashtags: ['phuquoc', 'baisao', 'beach', 'sunset'],
    commentsCount: 1,
    createdAt: new Date('2026-09-20T10:00:00Z')
  },
  {
    _id: '65f000000000000000000103',
    title: 'Check-in cầu Rồng & Cù Lao Chàm - Đà Nẵng Hội An đáng sống',
    content: 'Đà Nẵng luôn đem lại cảm giác yên bình và văn minh. Tối xem Cầu Rồng phun lửa, ban ngày lặn ngắm san hô ở Cù Lao Chàm, tối ghé phố cổ Hội An thả đèn hoa đăng lung linh. #danang #hoian #culaocham',
    images: [
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Đà Nẵng',
    coordinates: { lat: 16.0544, lng: 108.2022 },
    travelDate: new Date('2026-08-10'),
    cost: 4100000,
    visibility: 'public',
    author: {
      _id: '65f000000000000000000004',
      name: 'Minh Hoàng',
      username: 'hoang_backpacker',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
      role: 'member'
    },
    likes: [],
    hashtags: ['danang', 'hoian', 'culaocham'],
    commentsCount: 0,
    createdAt: new Date('2026-08-10T14:00:00Z')
  }
];

const cityCoordinatesMap = {
  'hà nội': { lat: 21.0285, lng: 105.8542 },
  'hà giang': { lat: 22.8233, lng: 104.9839 },
  'cao bằng': { lat: 22.6657, lng: 106.2579 },
  'bắc kạn': { lat: 22.4110, lng: 105.8306 },
  'tuyên quang': { lat: 21.8234, lng: 105.2143 },
  'lào cai': { lat: 22.4856, lng: 103.9707 },
  'sapa': { lat: 22.3364, lng: 103.8438 },
  'điện biên': { lat: 21.3863, lng: 103.0169 },
  'lai châu': { lat: 22.3946, lng: 103.4586 },
  'sơn la': { lat: 21.3281, lng: 103.9139 },
  'yên bái': { lat: 21.7169, lng: 104.1637 },
  'hòa bình': { lat: 20.8206, lng: 105.3377 },
  'thái nguyên': { lat: 21.5942, lng: 105.8482 },
  'lạng sơn': { lat: 21.8528, lng: 106.7614 },
  'quảng ninh': { lat: 21.0069, lng: 107.2925 },
  'hạ long': { lat: 20.9505, lng: 107.0734 },
  'phú thọ': { lat: 21.3229, lng: 105.4020 },
  'việt trì': { lat: 21.3227, lng: 105.4019 },
  'vĩnh phúc': { lat: 21.3088, lng: 105.6046 },
  'bắc ninh': { lat: 21.1861, lng: 106.0763 },
  'hải phòng': { lat: 20.8449, lng: 106.6881 },
  'hưng yên': { lat: 20.6464, lng: 106.0514 },
  'thái bình': { lat: 20.4463, lng: 106.3369 },
  'hà nam': { lat: 20.5834, lng: 105.9227 },
  'nam định': { lat: 20.4207, lng: 105.8570 },
  'ninh bình': { lat: 20.2506, lng: 105.9745 },
  'mù cang chải': { lat: 21.1444, lng: 104.1636 },
  'thanh hóa': { lat: 19.8067, lng: 105.7766 },
  'nghệ an': { lat: 18.6796, lng: 105.6813 },
  'vinh': { lat: 18.6796, lng: 105.6813 },
  'hà tĩnh': { lat: 18.3432, lng: 105.9060 },
  'quảng bình': { lat: 17.4850, lng: 106.6053 },
  'đồng hới': { lat: 17.4850, lng: 106.6053 },
  'huế': { lat: 16.4637, lng: 107.5909 },
  'quảng trị': { lat: 16.7430, lng: 107.1850 },
  'đà nẵng': { lat: 16.0544, lng: 108.2022 },
  'quảng nam': { lat: 15.5653, lng: 108.4877 },
  'hội an': { lat: 15.8801, lng: 108.3380 },
  'quảng ngãi': { lat: 15.1204, lng: 108.7923 },
  'quy nhơn': { lat: 13.7820, lng: 109.2197 },
  'phú yên': { lat: 13.0955, lng: 109.3208 },
  'tuy hòa': { lat: 13.0955, lng: 109.3208 },
  'nha trang': { lat: 12.2388, lng: 109.1967 },
  'phan rang': { lat: 11.1310, lng: 108.9963 },
  'phan thiết': { lat: 10.9286, lng: 108.1015 },
  'đà lạt': { lat: 11.9404, lng: 108.4583 },
  'kon tum': { lat: 14.3477, lng: 108.0002 },
  'pleiku': { lat: 13.9833, lng: 108.0000 },
  'buôn ma thuột': { lat: 12.6677, lng: 108.0377 },
  'phú quốc': { lat: 10.2899, lng: 103.9840 },
  'vũng tàu': { lat: 10.3460, lng: 107.0843 },
  'hồ chí minh': { lat: 10.8231, lng: 106.6297 },
  'sài gòn': { lat: 10.8231, lng: 106.6297 },
  'biên hòa': { lat: 10.9449, lng: 106.8243 },
  'tây ninh': { lat: 11.3114, lng: 106.0977 },
  'long xuyên': { lat: 10.3864, lng: 105.4350 },
  'cần thơ': { lat: 10.0452, lng: 105.7469 },
  'sóc trăng': { lat: 9.6025, lng: 105.9739 },
  'bạc liệu': { lat: 9.2981, lng: 105.7240 },
  'cà mau': { lat: 10.0371, lng: 105.7883 },
  'mỹ tho': { lat: 10.3603, lng: 106.3623 },
  'bến tre': { lat: 10.2415, lng: 106.3483 },
  'trà vinh': { lat: 9.9497, lng: 106.3427 },
  'rạch giá': { lat: 10.0125, lng: 105.0807 },
  'hà tiên': { lat: 10.3833, lng: 104.4833 },
  'côn đảo': { lat: 8.7268, lng: 106.6040 }
};

const resolveCoordinates = (locationName, inputCoords) => {
  if (inputCoords && inputCoords.lat && inputCoords.lng) return inputCoords;
  const cleanName = stripAccents(locationName);
  for (const [key, coords] of Object.entries(cityCoordinatesMap)) {
    if (cleanName.includes(stripAccents(key))) return coords;
  }
  return { lat: 16.0544, lng: 108.2022 };
};

// @desc    Gợi ý điểm đến cho thanh search (chỉ tên location, kèm số bài viết)
// @route   GET /api/posts/locations/suggest?q=...
// @access  Public
const stripAccents = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toDisplayName = (key) => key.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export const suggestLocations = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.status(200).json({ success: true, data: [] });

    const regex = new RegExp(escapeRegex(q), 'i');
    const qNoAccent = stripAccents(q);

    const suggestions = [];
    const seen = new Set();

    // 1) Điểm đến đã có bài viết (ưu tiên nhiều bài nhất)
    if (mongoose.connection.readyState === 1) {
      const postDerived = await Post.aggregate([
        { $match: { location: regex } },
        {
          $group: {
            _id: { $toLower: '$location' },
            name: { $first: '$location' },
            postCount: { $sum: 1 }
          }
        },
        { $sort: { postCount: -1, name: 1 } },
        { $limit: 6 }
      ]);
      postDerived.forEach((s) => {
        const normKey = stripAccents(s._id);
        if (!seen.has(normKey)) {
          seen.add(normKey);
          suggestions.push({ name: s.name, postCount: s.postCount });
        }
      });
    } else {
      fallbackPosts.forEach((p) => {
        if (regex.test(p.location) && !seen.has(p.location.toLowerCase())) {
          seen.add(p.location.toLowerCase());
          suggestions.push({ name: p.location, postCount: 1 });
        }
      });
    }

    // 2) Thành phố trong danh sách tọa độ (kể cả chưa có bài viết), gõ không dấu vẫn ra
    for (const [key] of Object.entries(cityCoordinatesMap)) {
      if (suggestions.length >= 8) break;
      const normKey = stripAccents(key);
      const qLower = qNoAccent.toLowerCase();
      if (normKey.includes(qLower) && !seen.has(normKey)) {
        seen.add(normKey);
        suggestions.push({ name: toDisplayName(key), postCount: 0 });
      }
    }

    return res.status(200).json({ success: true, data: suggestions.slice(0, 8) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Feed Posts with server pagination & follower-only privacy filter
// @route   GET /api/posts
// @access  Public (Optional Auth)
export const getFeedPosts = async (req, res, next) => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      // Offline fallback with follower-only privacy filter
      let visibleFallback = fallbackPosts;
      if (!req.user) {
        visibleFallback = fallbackPosts.filter((p) => p.visibility === 'public');
      } else if (req.user.role !== 'admin') {
        const uId = req.user._id.toString();
        const following = (req.user.following || []).map((id) => id.toString());
        visibleFallback = fallbackPosts.filter((p) => {
          if (p.visibility === 'public') return true;
          const authorId = (p.author?._id || p.author).toString();
          return authorId === uId || following.includes(authorId);
        });
      }

      // Cùng công thức xếp hạng như chế độ DB
      const fallbackScore = (p) =>
        ((p.likes?.length || 0) * 3 + (p.commentsCount || 0) * 2 + 1) /
        Math.pow((Date.now() - new Date(p.createdAt)) / 3600000 + 2, 1.2);
      visibleFallback = [...visibleFallback].sort((a, b) => fallbackScore(b) - fallbackScore(a));

      return res.status(200).json({
        success: true,
        count: visibleFallback.length,
        total: visibleFallback.length,
        page: 1,
        pages: 1,
        hasMore: false,
        data: visibleFallback
      });
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 6;
    const skip = (page - 1) * limit;

    const { search, location, hashtag, feedType, authorId } = req.query;
    const queryConditions = [];

    if (authorId) {
      // Aggregation không tự cast như find() — phải tự chuyển ObjectId
      if (!mongoose.isValidObjectId(authorId)) {
        return res.status(200).json({ success: true, count: 0, total: 0, page, pages: 0, hasMore: false, data: [] });
      }
      queryConditions.push({ author: new mongoose.Types.ObjectId(authorId) });
    }

    if (search) {
      const searchRegex = new RegExp(search, 'i');
      queryConditions.push({
        $or: [
          { title: searchRegex },
          { content: searchRegex },
          { location: searchRegex },
          { hashtags: { $in: [search.replace(/^#/, '').toLowerCase()] } }
        ]
      });
    }

    if (location) queryConditions.push({ location: new RegExp(location, 'i') });
    if (hashtag) queryConditions.push({ hashtags: hashtag.replace(/^#/, '').toLowerCase() });

    // Privacy & Follower Filter (Topic 5 technical requirement)
    if (!req.user) {
      queryConditions.push({ visibility: 'public' });
    } else {
      const currentUserId = req.user._id;
      const followingIds = req.user.following || [];

      if (feedType === 'following') {
        queryConditions.push({
          author: { $in: [...followingIds, currentUserId] }
        });
      }

      queryConditions.push({
        $or: [
          { visibility: 'public' },
          { author: currentUserId },
          { visibility: 'followers', author: { $in: followingIds } }
        ]
      });
    }

    const finalQuery = queryConditions.length > 0 ? { $and: queryConditions } : {};

    const totalPosts = await Post.countDocuments(finalQuery);

    // Thứ tự lướt kiểu Facebook: bài nhiều tương tác nổi lên, trượt dần theo thời gian.
    // score = (like*3 + comment*2 + 1) / (số giờ cũ + 2)^1.2 — làm tròn theo giờ để
    // thứ tự ổn định giữa các trang khi cuộn vô hạn.
    const rankedPosts = await Post.aggregate([
      { $match: finalQuery },
      { $lookup: { from: 'comments', localField: '_id', foreignField: 'post', as: 'commentDocs' } },
      { $addFields: {
        likesCount: { $size: '$likes' },
        commentsCount: { $size: '$commentDocs' },
        hoursOld: { $floor: { $divide: [{ $subtract: [new Date(), '$createdAt'] }, 3600000] } }
      } },
      { $addFields: {
        score: {
          $divide: [
            { $add: [{ $multiply: ['$likesCount', 3] }, { $multiply: ['$commentsCount', 2] }, 1] },
            { $pow: [{ $add: ['$hoursOld', 2] }, 1.2] }
          ]
        }
      } },
      { $sort: { score: -1, rankSalt: -1, createdAt: -1, _id: 1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: {
        from: 'users',
        localField: 'author',
        foreignField: '_id',
        as: 'author',
        pipeline: [{ $project: { name: 1, username: 1, avatar: 1, role: 1 } }]
      } },
      { $unwind: '$author' },
      { $project: { commentDocs: 0 } }
    ]);

    const postsWithCounts = rankedPosts.map((post) => ({
      ...post,
      isLiked: req.user ? post.likes.some((id) => id.toString() === req.user._id.toString()) : false
    }));

    res.status(200).json({
      success: true,
      count: postsWithCounts.length,
      total: totalPosts,
      page,
      pages: Math.ceil(totalPosts / limit),
      hasMore: skip + postsWithCounts.length < totalPosts,
      data: postsWithCounts
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single post details with strict follower-only access check
// @route   GET /api/posts/:id
// @access  Public (Optional Auth)
export const getPostById = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const post = fallbackPosts.find((p) => p._id === req.params.id) || fallbackPosts[0];
      return res.status(200).json({ success: true, data: post });
    }

    const post = await Post.findById(req.params.id).populate('author', 'name username avatar role followers');
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    // Strict Security Check:
    if (post.visibility === 'followers') {
      if (!req.user) {
        return res.status(403).json({
          success: false,
          message: 'Bài viết này ở chế độ "Chỉ người theo dõi". Vui lòng đăng nhập và theo dõi tác giả để xem.'
        });
      }

      const isAuthor = post.author._id.toString() === req.user._id.toString();
      const authorFollowers = post.author?.followers || [];
      const isFollowing = authorFollowers.some((fId) => (fId._id || fId).toString() === req.user._id.toString());

      if (!isAuthor && !isFollowing && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Bạn chưa theo dõi tác giả của bài viết này.'
        });
      }
    }

    const commentCount = await Comment.countDocuments({ post: post._id });
    const postObj = post.toObject();
    postObj.commentsCount = commentCount;
    postObj.isLiked = req.user ? post.likes.some((id) => id.toString() === req.user._id.toString()) : false;

    res.status(200).json({ success: true, data: postObj });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new Travel Post
// @route   POST /api/posts
// @access  Private
export const createPost = async (req, res, next) => {
  try {
    const { title, content, location, travelDate, cost, visibility, lat, lng } = req.body;

    if (!title || !content || !location) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đủ tiêu đề, nội dung và địa điểm' });
    }

    let images = [];
    if (req.files && req.files.length > 0) {
      images = req.files.map((file) => `/uploads/${file.filename}`);
    } else if (req.body.images) {
      images = Array.isArray(req.body.images) ? req.body.images : [req.body.images];
    }

    if (images.length > 6) {
      return res.status(400).json({ success: false, message: 'Mỗi bài viết chỉ được đính kèm tối đa 6 ảnh' });
    }

    const hashtagRegex = /#([\p{L}\p{N}_]+)/gu;
    const matches = content.match(hashtagRegex) || [];
    const hashtags = Array.from(new Set(matches.map((h) => h.replace(/^#/, '').toLowerCase())));
    const coords = resolveCoordinates(location, { lat: parseFloat(lat), lng: parseFloat(lng) });

    if (mongoose.connection.readyState === 1) {
      const post = await Post.create({
        title,
        content,
        images,
        location,
        coordinates: coords,
        travelDate: travelDate || Date.now(),
        cost: cost ? parseFloat(cost) : 0,
        visibility: visibility || 'public',
        author: req.user._id,
        hashtags
      });

      const populatedPost = await Post.findById(post._id).populate('author', 'name username avatar role');
      broadcastNewPost(populatedPost);

      return res.status(201).json({
        success: true,
        message: 'Đăng bài viết nhật ký du lịch thành công',
        data: populatedPost
      });
    } else {
      // In-Memory post
      const newPost = {
        _id: new mongoose.Types.ObjectId().toString(),
        title,
        content,
        images: images.length > 0 ? images : ['https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80'],
        location,
        coordinates: coords,
        travelDate: travelDate || new Date(),
        cost: cost ? parseFloat(cost) : 0,
        visibility: visibility || 'public',
        author: {
          _id: req.user._id,
          name: req.user.name || 'Thành viên',
          username: req.user.username || 'user',
          avatar: req.user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
          role: req.user.role || 'member'
        },
        likes: [],
        hashtags,
        commentsCount: 0,
        createdAt: new Date()
      };
      fallbackPosts.unshift(newPost);
      broadcastNewPost(newPost);

      return res.status(201).json({
        success: true,
        message: 'Đăng bài viết nhật ký du lịch thành công (Chế độ offline)',
        data: newPost
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update post
// @route   PUT /api/posts/:id
// @access  Private
export const updatePost = async (req, res, next) => {
  try {
    const { title, content, location, travelDate, cost, visibility, lat, lng } = req.body;
    let newImages = null;
    let retainedImages = [];
    if (req.body.existingImages !== undefined) {
      try {
        retainedImages = JSON.parse(req.body.existingImages);
      } catch {
        return res.status(400).json({ success: false, message: 'Danh sách ảnh hiện có không hợp lệ' });
      }
      if (!Array.isArray(retainedImages) || retainedImages.some((image) => typeof image !== 'string')) {
        return res.status(400).json({ success: false, message: 'Danh sách ảnh hiện có không hợp lệ' });
      }
    } else if (req.body.images !== undefined) {
      retainedImages = Array.isArray(req.body.images) ? req.body.images : [req.body.images];
    }

    if (req.files?.length || req.body.existingImages !== undefined || req.body.images !== undefined) {
      newImages = [
        ...retainedImages,
        ...(req.files || []).map((file) => `/uploads/${file.filename}`)
      ];
      if (newImages.length > 6) {
        return res.status(400).json({ success: false, message: 'Mỗi bài viết chỉ được đính kèm tối đa 6 ảnh' });
      }
    }

    let hashtags = null;
    if (content) {
      const hashtagRegex = /#([\p{L}\p{N}_]+)/gu;
      const matches = content.match(hashtagRegex) || [];
      hashtags = Array.from(new Set(matches.map((h) => h.replace(/^#/, '').toLowerCase())));
    }

    if (mongoose.connection.readyState !== 1) {
      const post = fallbackPosts.find((p) => p._id === req.params.id);
      if (post) {
        if (title) post.title = title;
        if (content) {
          post.content = content;
          post.hashtags = hashtags;
        }
        if (location) {
          post.location = location;
          post.coordinates = resolveCoordinates(location, { lat: parseFloat(lat), lng: parseFloat(lng) });
        }
        if (travelDate) post.travelDate = travelDate;
        if (cost !== undefined) post.cost = parseFloat(cost);
        if (visibility) post.visibility = visibility;
        if (newImages) post.images = newImages;

        return res.status(200).json({ success: true, message: 'Cập nhật bài viết thành công', data: post });
      }
      return res.status(200).json({ success: true, message: 'Cập nhật bài viết thành công' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa bài viết này' });
    }

    if (title) post.title = title;
    if (content) {
      post.content = content;
      post.hashtags = hashtags;
    }
    if (location) {
      post.location = location;
      post.coordinates = resolveCoordinates(location, { lat: parseFloat(lat), lng: parseFloat(lng) });
    }
    if (travelDate) post.travelDate = travelDate;
    if (cost !== undefined) post.cost = parseFloat(cost);
    if (visibility) post.visibility = visibility;
    if (newImages) post.images = newImages;

    await post.save();
    const updatedPost = await Post.findById(post._id).populate('author', 'name username avatar role');
    res.status(200).json({ success: true, message: 'Cập nhật bài viết thành công', data: updatedPost });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete post
// @route   DELETE /api/posts/:id
// @access  Private
export const deletePost = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const post = await Post.findById(req.params.id);
      if (!post) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
      }

      if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa bài viết này' });
      }

      await Post.findByIdAndDelete(req.params.id);
      await Comment.deleteMany({ post: req.params.id });
    } else {
      const index = fallbackPosts.findIndex((p) => p._id === req.params.id);
      if (index !== -1) {
        fallbackPosts.splice(index, 1);
      }
    }
    res.status(200).json({ success: true, message: 'Đã xóa bài viết thành công' });
  } catch (error) {
    next(error);
  }
};

// @desc    Like / Unlike post with Anti-duplicate mechanism (Topic 5 requirement)
// @route   POST /api/posts/:id/like
// @access  Private
export const toggleLikePost = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      // In-Memory Like toggle
      const post = fallbackPosts.find((p) => p._id === req.params.id);
      if (post) {
        const uId = req.user._id.toString();
        const hasLiked = post.likes.some((id) => id.toString() === uId);
        if (hasLiked) {
          post.likes = post.likes.filter((id) => id.toString() !== uId);
        } else {
          post.likes.push(uId);
          const authorId = post.author?._id?.toString() || post.author?.toString();
          if (authorId && authorId !== uId) {
            await notifyUser({
              recipient: authorId,
              sender: req.user,
              type: 'like',
              post: post._id,
              message: `${req.user.name} đã thích bài viết của bạn`
            });
          }
        }
        broadcastPostLikeUpdate(post._id, post.likes.length, post.likes);
        return res.status(200).json({
          success: true,
          isLiked: !hasLiked,
          likesCount: post.likes.length
        });
      }
      return res.status(200).json({ success: true, isLiked: true, likesCount: 1 });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    const userId = req.user._id;
    const isLiked = post.likes.some((id) => id.toString() === userId.toString());

    if (isLiked) {
      // Atomic anti-duplicate unlike
      const updatedPost = await Post.findByIdAndUpdate(
        req.params.id,
        { $pull: { likes: userId } },
        { new: true }
      );
      broadcastPostLikeUpdate(updatedPost._id, updatedPost.likes.length, updatedPost.likes);

      return res.status(200).json({
        success: true,
        message: 'Đã bỏ thích bài viết',
        isLiked: false,
        likesCount: updatedPost.likes.length
      });
    } else {
      // Atomic anti-duplicate like via $addToSet
      const updatedPost = await Post.findByIdAndUpdate(
        req.params.id,
        { $addToSet: { likes: userId } },
        { new: true }
      );

      if (post.author.toString() !== userId.toString()) {
        await notifyUser({
          recipient: post.author,
          sender: req.user,
          type: 'like',
          post: post._id,
          message: `${req.user.name} đã thích bài viết của bạn`
        });
      }

      broadcastPostLikeUpdate(updatedPost._id, updatedPost.likes.length, updatedPost.likes);

      return res.status(200).json({
        success: true,
        message: 'Đã thích bài viết',
        isLiked: true,
        likesCount: updatedPost.likes.length
      });
    }
  } catch (error) {
    next(error);
  }
};
