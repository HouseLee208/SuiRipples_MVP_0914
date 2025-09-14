const express = require('express');
const router = express.Router();
const suiService = require('../services/suiService');

// 中間件：檢查是否已認證
const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  next();
};

// 中間件：檢查KOL權限
const requireKOL = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  if (req.session.user.role !== 'KOL' && req.session.user.role !== '超級管理員') {
    return res.status(403).json({ success: false, error: 'KOL access required' });
  }
  next();
};

// ===== 市場相關API =====

/**
 * 獲取所有可購買的NFT Collection（按KOL分組）
 * GET /api/nft/marketplace/kols
 */
router.get('/marketplace/kols', async (req, res) => {
  try {
    console.log('📊 Fetching marketplace KOL data...');
    
    // 獲取所有Collection
    const collections = await suiService.getAllCollections();
    
    // 按KOL分組
    const kolMap = new Map();
    
    collections.forEach(collection => {
      if (!kolMap.has(collection.kol_address)) {
        kolMap.set(collection.kol_address, {
          kol_address: collection.kol_address,
          kol_name: suiService.formatAddress(collection.kol_address), // 後續可從數據庫獲取真實名稱
          total_collections: 0,
          total_nfts_available: 0,
          collections: []
        });
      }
      
      const kolData = kolMap.get(collection.kol_address);
      kolData.total_collections += 1;
      kolData.total_nfts_available += (collection.max_supply - collection.minted_count);
      kolData.collections.push({
        collection_id: collection.collection_id,
        name: collection.name,
        symbol: collection.symbol,
        price: collection.price,
        price_sui: suiService.mistToSui(collection.price),
        available: collection.max_supply - collection.minted_count,
        total: collection.max_supply,
        is_active: collection.is_active,
        image_url: collection.image_url,
        member_benefits: collection.member_benefits,
        description: collection.description
      });
    });

    const kolsData = Array.from(kolMap.values()).filter(kol => 
      kol.collections.some(c => c.is_active && c.available > 0)
    );

    console.log(`✅ Found ${kolsData.length} KOLs with available NFTs`);
    
    res.json({
      success: true,
      data: kolsData
    });
  } catch (error) {
    console.error('❌ Error fetching marketplace data:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch marketplace data' 
    });
  }
});

/**
 * 獲取Collection詳細資訊
 * GET /api/nft/collection/:collectionId
 */
router.get('/collection/:collectionId', async (req, res) => {
  try {
    const { collectionId } = req.params;
    console.log(`🔍 Fetching collection details: ${collectionId}`);
    
    const collection = await suiService.getCollectionDetails(collectionId);
    
    // 增加格式化數據
    const formattedCollection = {
      ...collection,
      price_sui: suiService.mistToSui(collection.price),
      available: collection.max_supply - collection.minted_count,
      kol_name: suiService.formatAddress(collection.kol_address),
      sold_percentage: Math.round((collection.minted_count / collection.max_supply) * 100)
    };
    
    console.log(`✅ Collection details fetched: ${collection.name}`);
    
    res.json({
      success: true,
      data: formattedCollection
    });
  } catch (error) {
    console.error('❌ Error fetching collection details:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch collection details' 
    });
  }
});

// ===== 用戶NFT相關API =====

/**
 * 獲取用戶擁有的NFT
 * GET /api/nft/my-nfts
 */
router.get('/my-nfts', requireAuth, async (req, res) => {
  try {
    const userWallet = req.session.user.wallet_address;
    console.log(`👤 Fetching NFTs for user: ${suiService.formatAddress(userWallet)}`);
    
    const userNFTs = await suiService.getUserNFTs(userWallet);
    
    // 為每個NFT獲取Collection詳細資訊
    const enrichedNFTs = await Promise.all(
      userNFTs.map(async (nft) => {
        try {
          const collection = await suiService.getCollectionDetails(nft.collection_id);
          return {
            ...nft,
            collection_name: collection.name,
            collection_symbol: collection.symbol,
            kol_name: suiService.formatAddress(collection.kol_address),
            collection_image_url: collection.image_url,
            mint_date: new Date(nft.mint_timestamp).toLocaleDateString('zh-TW'),
            // TODO: 從動態字段獲取積分
            points: 0 
          };
        } catch (error) {
          console.error(`Error enriching NFT ${nft.nft_id}:`, error);
          return {
            ...nft,
            collection_name: 'Unknown',
            kol_name: suiService.formatAddress(nft.kol_address),
            mint_date: new Date(nft.mint_timestamp).toLocaleDateString('zh-TW'),
            points: 0
          };
        }
      })
    );
    
    console.log(`✅ Found ${enrichedNFTs.length} NFTs for user`);
    
    res.json({
      success: true,
      data: enrichedNFTs,
      total: enrichedNFTs.length
    });
  } catch (error) {
    console.error('❌ Error fetching user NFTs:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch user NFTs' 
    });
  }
});

// ===== KOL管理相關API =====

/**
 * 獲取KOL的Collection
 * GET /api/nft/kol/collections
 */
router.get('/kol/collections', requireKOL, async (req, res) => {
  try {
    const kolWallet = req.session.user.wallet_address;
    console.log(`👑 Fetching collections for KOL: ${suiService.formatAddress(kolWallet)}`);
    
    const collections = await suiService.getKOLCollections(kolWallet);
    
    // 格式化數據並計算統計
    const formattedCollections = collections.map(collection => ({
      ...collection,
      price_sui: suiService.mistToSui(collection.price),
      available: collection.max_supply - collection.minted_count,
      sold_percentage: Math.round((collection.minted_count / collection.max_supply) * 100),
      created_date: new Date(collection.created_at).toLocaleDateString('zh-TW')
    }));
    
    // 計算總統計
    const totalCollections = formattedCollections.length;
    const totalNFTsMinted = formattedCollections.reduce((sum, c) => sum + c.minted_count, 0);
    const activeCollections = formattedCollections.filter(c => c.is_active).length;
    
    console.log(`✅ KOL has ${totalCollections} collections, ${totalNFTsMinted} NFTs minted`);
    
    res.json({
      success: true,
      data: formattedCollections,
      stats: {
        total_collections: totalCollections,
        active_collections: activeCollections,
        total_nfts_minted: totalNFTsMinted,
        total_nfts_available: formattedCollections.reduce((sum, c) => sum + c.available, 0)
      }
    });
  } catch (error) {
    console.error('❌ Error fetching KOL collections:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch KOL collections' 
    });
  }
});

/**
 * 準備KOL註冊交易 (返回待簽名交易)
 * POST /api/nft/prepare-register-kol
 */
router.post('/prepare-register-kol', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    
    // 檢查用戶是否為KOL
    if (user.role !== 'KOL') {
      return res.status(403).json({
        success: false,
        error: 'Only KOL users can register on blockchain'
      });
    }
    
    console.log(`🎯 Preparing KOL registration for: ${user.wallet_address}`);
    
    // 準備註冊交易
    const txData = await suiService.prepareRegisterKOLTransaction(user.wallet_address);
    
    console.log(`✅ KOL registration transaction prepared`);
    
    res.json({
      success: true,
      data: {
        txBytes: txData.txBytes,
        sender: txData.sender,
        message: 'KOL registration transaction prepared, please sign with wallet'
      }
    });
  } catch (error) {
    console.error('❌ Error preparing KOL registration:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to prepare KOL registration'
    });
  }
});

/**
 * 執行已簽名的KOL註冊交易
 * POST /api/nft/execute-register-kol
 */
router.post('/execute-register-kol', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    const { signedTransaction } = req.body;
    
    // 檢查用戶是否為KOL
    if (user.role !== 'KOL') {
      return res.status(403).json({
        success: false,
        error: 'Only KOL users can register on blockchain'
      });
    }
    
    if (!signedTransaction) {
      return res.status(400).json({
        success: false,
        error: 'Signed transaction is required'
      });
    }
    
    console.log(`⚡ Executing KOL registration for: ${user.wallet_address}`);
    
    // 執行簽名後的交易
    const result = await suiService.executeSignedRegisterKOL(signedTransaction);
    
    console.log(`✅ KOL registered successfully with digest: ${result.digest}`);
    
    res.json({
      success: true,
      data: {
        transaction_hash: result.digest,
        kol_cap_id: result.kol_cap_id,
        message: 'Successfully registered as KOL on Sui blockchain!'
      }
    });
  } catch (error) {
    console.error('❌ Error executing KOL registration:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to execute KOL registration'
    });
  }
});

/**
 * 準備建立Collection的交易 (返回待簽名交易)
 * POST /api/nft/prepare-create-collection
 */
router.post('/prepare-create-collection', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    
    // 檢查用戶是否為KOL
    if (user.role !== 'KOL') {
      return res.status(403).json({
        success: false,
        error: 'Only KOL users can create collections'
      });
    }
    
    const { name, symbol, description, max_supply, price_sui } = req.body;
    
    // 驗證必要欄位
    if (!name || !symbol || !description || !price_sui) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, symbol, description, price_sui'
      });
    }
    
    console.log(`🎨 Preparing collection transaction for KOL: ${user.wallet_address}`);
    console.log(`Collection details:`, { name, symbol, description, max_supply, price_sui });
    
    // 準備交易
    const txData = await suiService.prepareCreateCollectionTransaction({
      kol_address: user.wallet_address,
      name: name.trim(),
      symbol: symbol.trim().toUpperCase(),
      description: description.trim(),
      max_supply: max_supply || null,
      price_sui: parseFloat(price_sui)
    });
    
    console.log(`✅ Transaction prepared for collection: ${name}`);
    
    res.json({
      success: true,
      data: {
        txBytes: txData.txBytes,
        sender: txData.sender,
        message: 'Transaction prepared, please sign with wallet'
      }
    });
  } catch (error) {
    console.error('❌ Error preparing collection transaction:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to prepare transaction'
    });
  }
});

/**
 * 執行已簽名的建立Collection交易
 * POST /api/nft/execute-create-collection
 */
router.post('/execute-create-collection', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    const { signedTransaction } = req.body;
    
    // 檢查用戶是否為KOL
    if (user.role !== 'KOL') {
      return res.status(403).json({
        success: false,
        error: 'Only KOL users can create collections'
      });
    }
    
    if (!signedTransaction) {
      return res.status(400).json({
        success: false,
        error: 'Signed transaction is required'
      });
    }
    
    console.log(`⚡ Executing signed transaction for KOL: ${user.wallet_address}`);
    
    // 執行簽名後的交易
    const result = await suiService.executeSignedCreateCollection(signedTransaction);
    
    console.log(`✅ Collection created successfully with digest: ${result.digest}`);
    
    res.json({
      success: true,
      data: {
        transaction_hash: result.digest,
        collection_id: result.collection_id,
        message: 'Collection created successfully on Sui blockchain!'
      }
    });
  } catch (error) {
    console.error('❌ Error executing signed transaction:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to execute transaction'
    });
  }
});

/**
 * 鑄造NFT (需要用戶認證)
 * POST /api/nft/mint
 */
router.post('/mint', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    const { collection_id } = req.body;
    
    if (!collection_id) {
      return res.status(400).json({
        success: false,
        error: 'Collection ID is required'
      });
    }
    
    console.log(`⚡ Minting NFT for user: ${user.wallet_address}, Collection: ${collection_id}`);
    
    // 呼叫SuiService鑄造NFT
    const result = await suiService.mintNFT({
      user_address: user.wallet_address,
      collection_id: collection_id
    });
    
    console.log(`✅ NFT minted successfully for ${user.wallet_address}`);
    
    res.json({
      success: true,
      data: {
        transaction_hash: result.digest,
        nft_id: result.nft_id,
        message: 'NFT minted successfully'
      }
    });
  } catch (error) {
    console.error('❌ Error minting NFT:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to mint NFT'
    });
  }
});

// ===== 統計相關API =====

/**
 * 獲取合約整體統計
 * GET /api/nft/stats
 */
router.get('/stats', async (req, res) => {
  try {
    console.log('📊 Fetching contract statistics...');
    
    const stats = await suiService.getContractStats();
    
    console.log('✅ Contract statistics fetched');
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('❌ Error fetching contract stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch contract statistics' 
    });
  }
});

/**
 * 獲取最近的mint活動
 * GET /api/nft/recent-mints
 */
router.get('/recent-mints', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    console.log(`📊 Fetching recent ${limit} mint events...`);
    
    const recentMints = await suiService.getRecentMintEvents(limit);
    
    const formattedMints = recentMints.map(mint => ({
      ...mint,
      total_paid_sui: suiService.mistToSui(mint.total_paid),
      platform_fee_sui: suiService.mistToSui(mint.platform_fee),
      kol_revenue_sui: suiService.mistToSui(mint.kol_revenue),
      buyer_short: suiService.formatAddress(mint.buyer),
      kol_short: suiService.formatAddress(mint.kol_address),
      mint_date: new Date(mint.timestamp).toLocaleDateString('zh-TW'),
      mint_time: new Date(mint.timestamp).toLocaleTimeString('zh-TW')
    }));
    
    console.log(`✅ Found ${formattedMints.length} recent mints`);
    
    res.json({
      success: true,
      data: formattedMints
    });
  } catch (error) {
    console.error('❌ Error fetching recent mints:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch recent mints' 
    });
  }
});

module.exports = router;