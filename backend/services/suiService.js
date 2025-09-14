const { SuiClient, getFullnodeUrl } = require('@mysten/sui/client');
const { Transaction } = require('@mysten/sui/transactions');
const { fromBase64 } = require('@mysten/sui/utils');
const CONTRACT_CONFIG = require('../config/contract');
require('dotenv').config();

// 初始化Sui客戶端
const suiClient = new SuiClient({ 
  url: getFullnodeUrl(CONTRACT_CONFIG.NETWORK) 
});

class SuiService {
  constructor() {
    this.client = suiClient;
    this.packageId = CONTRACT_CONFIG.PACKAGE_ID;
    this.moduleName = CONTRACT_CONFIG.MODULE_NAME;
  }

  // ===== 基礎查詢功能 =====
  
  /**
   * 查詢Package資訊
   */
  async getPackageInfo() {
    try {
      const packageInfo = await this.client.getObject({
        id: this.packageId,
        options: {
          showContent: true,
          showDisplay: true,
          showType: true
        }
      });
      return packageInfo;
    } catch (error) {
      console.error('Error fetching package info:', error);
      throw error;
    }
  }

  /**
   * 查詢所有NFT Collection
   */
  async getAllCollections() {
    try {
      // 查詢CollectionCreated事件
      const events = await this.client.queryEvents({
        query: {
          MoveEventType: `${this.packageId}::${this.moduleName}::CollectionCreated`
        },
        limit: 50,
        order: 'descending'
      });

      const collections = [];
      for (const event of events.data) {
        const eventData = event.parsedJson;
        // 查詢Collection物件詳細資訊
        try {
          const collectionObj = await this.client.getObject({
            id: eventData.collection_id,
            options: {
              showContent: true,
              showType: true
            }
          });

          if (collectionObj.data && collectionObj.data.content && collectionObj.data.content.fields) {
            const fields = collectionObj.data.content.fields;
            collections.push({
              collection_id: eventData.collection_id,
              kol_address: eventData.kol_address,
              name: eventData.name,
              symbol: eventData.symbol,
              max_supply: parseInt(eventData.max_supply),
              price: parseInt(eventData.price),
              minted_count: parseInt(fields.minted_count),
              is_active: fields.is_active,
              description: fields.description,
              image_url: fields.image_url,
              member_benefits: fields.member_benefits,
              created_at: new Date(event.timestampMs).toISOString()
            });
          }
        } catch (objError) {
          console.error(`Error fetching collection ${eventData.collection_id}:`, objError);
          // 如果物件不存在或無法獲取，使用事件數據
          collections.push({
            collection_id: eventData.collection_id,
            kol_address: eventData.kol_address,
            name: eventData.name,
            symbol: eventData.symbol,
            max_supply: parseInt(eventData.max_supply),
            price: parseInt(eventData.price),
            minted_count: 0,
            is_active: true,
            created_at: new Date(event.timestampMs).toISOString()
          });
        }
      }

      return collections;
    } catch (error) {
      console.error('Error fetching collections:', error);
      throw error;
    }
  }

  /**
   * 查詢用戶擁有的NFT
   */
  async getUserNFTs(walletAddress) {
    try {
      // 查詢用戶擁有的所有物件
      const ownedObjects = await this.client.getOwnedObjects({
        owner: walletAddress,
        filter: {
          StructType: `${this.packageId}::${this.moduleName}::MembershipNFT`
        },
        options: {
          showContent: true,
          showType: true
        }
      });

      const nfts = [];
      for (const objRef of ownedObjects.data) {
        if (objRef.data && objRef.data.content && objRef.data.content.fields) {
          const fields = objRef.data.content.fields;
          nfts.push({
            nft_id: objRef.data.objectId,
            collection_id: fields.collection_id,
            kol_address: fields.kol_address,
            name: fields.name,
            token_id: parseInt(fields.token_id),
            description: fields.description,
            image_url: fields.image_url,
            member_benefits: fields.member_benefits,
            mint_timestamp: parseInt(fields.mint_timestamp)
          });
        }
      }

      return nfts;
    } catch (error) {
      console.error('Error fetching user NFTs:', error);
      throw error;
    }
  }

  /**
   * 查詢KOL的Collection
   */
  async getKOLCollections(kolAddress) {
    try {
      const allCollections = await this.getAllCollections();
      return allCollections.filter(collection => 
        collection.kol_address.toLowerCase() === kolAddress.toLowerCase()
      );
    } catch (error) {
      console.error('Error fetching KOL collections:', error);
      throw error;
    }
  }

  /**
   * 查詢Collection詳細資訊
   */
  async getCollectionDetails(collectionId) {
    try {
      const collectionObj = await this.client.getObject({
        id: collectionId,
        options: {
          showContent: true,
          showType: true,
          showDisplay: true
        }
      });

      if (!collectionObj.data || !collectionObj.data.content) {
        throw new Error('Collection not found');
      }

      const fields = collectionObj.data.content.fields;
      return {
        collection_id: collectionId,
        kol_address: fields.kol_address,
        name: fields.name,
        symbol: fields.symbol,
        description: fields.description,
        price: parseInt(fields.price),
        max_supply: parseInt(fields.max_supply),
        minted_count: parseInt(fields.minted_count),
        image_url: fields.image_url,
        member_benefits: fields.member_benefits,
        is_active: fields.is_active
      };
    } catch (error) {
      console.error('Error fetching collection details:', error);
      throw error;
    }
  }

  /**
   * 查詢最近的鑄造事件
   */
  async getRecentMintEvents(limit = 20) {
    try {
      const events = await this.client.queryEvents({
        query: {
          MoveEventType: `${this.packageId}::${this.moduleName}::NFTMintedWithFee`
        },
        limit,
        order: 'descending'
      });

      return events.data.map(event => ({
        nft_id: event.parsedJson.nft_id,
        collection_id: event.parsedJson.collection_id,
        buyer: event.parsedJson.buyer,
        kol_address: event.parsedJson.kol_address,
        total_paid: parseInt(event.parsedJson.total_paid),
        platform_fee: parseInt(event.parsedJson.platform_fee),
        kol_revenue: parseInt(event.parsedJson.kol_revenue),
        timestamp: new Date(event.timestampMs).toISOString(),
        tx_hash: event.id.txDigest
      }));
    } catch (error) {
      console.error('Error fetching mint events:', error);
      throw error;
    }
  }

  /**
   * 獲取合約統計數據
   */
  async getContractStats() {
    try {
      const [collections, recentMints] = await Promise.all([
        this.getAllCollections(),
        this.getRecentMintEvents(100)
      ]);

      // 計算統計數據
      const totalCollections = collections.length;
      const activeCollections = collections.filter(c => c.is_active).length;
      const totalNFTsMinted = collections.reduce((sum, c) => sum + c.minted_count, 0);
      const totalRevenue = recentMints.reduce((sum, m) => sum + m.total_paid, 0);
      const totalPlatformFees = recentMints.reduce((sum, m) => sum + m.platform_fee, 0);

      return {
        total_collections: totalCollections,
        active_collections: activeCollections,
        total_nfts_minted: totalNFTsMinted,
        total_revenue_sui: totalRevenue / 1000000000, // Convert MIST to SUI
        total_platform_fees_sui: totalPlatformFees / 1000000000,
        recent_mints: recentMints.slice(0, 10) // 最近10筆
      };
    } catch (error) {
      console.error('Error fetching contract stats:', error);
      throw error;
    }
  }

  // ===== 輔助功能 =====

  /**
   * 格式化Sui地址
   */
  formatAddress(address) {
    if (!address) return '';
    return address.length > 10 
      ? `${address.slice(0, 6)}...${address.slice(-4)}`
      : address;
  }

  /**
   * MIST轉SUI
   */
  mistToSui(mist) {
    return mist / 1000000000;
  }

  /**
   * SUI轉MIST
   */
  suiToMist(sui) {
    return sui * 1000000000;
  }

  /**
   * 準備KOL註冊交易
   */
  async prepareRegisterKOLTransaction(kol_address) {
    try {
      console.log(`🎯 [SuiService] Preparing register KOL transaction for: ${this.formatAddress(kol_address)}`);
      
      const tx = new Transaction();
      
      // 設置發送者
      tx.setSender(kol_address);
      
      // 設置氣體費用預算
      tx.setGasBudget(process.env.MAX_GAS_BUDGET || 100000000);
      
      // 調用register_kol函數
      tx.moveCall({
        target: `${this.packageId}::${this.moduleName}::register_kol`
      });
      
      // 構建交易字節
      const txBytes = await tx.build({ client: this.client });
      
      console.log(`✅ [SuiService] Register KOL transaction prepared`);
      
      return {
        txBytes: Array.from(txBytes),
        sender: kol_address
      };
    } catch (error) {
      console.error('❌ [SuiService] Error preparing register KOL transaction:', error);
      throw error;
    }
  }

  /**
   * 執行已簽名的KOL註冊交易
   */
  async executeSignedRegisterKOL(signedTransaction) {
    try {
      console.log(`⚡ [SuiService] Executing signed register KOL transaction`);
      
      // 提交簽名後的交易到Sui網路
      const result = await this.client.executeTransactionBlock({
        transactionBlock: signedTransaction,
        options: {
          showEvents: true,
          showEffects: true,
          showObjectChanges: true,
        },
      });
      
      console.log(`✅ [SuiService] KOL registration executed:`, result.digest);
      
      // 從objectChanges中找到創建的KOLCap物件
      let kolCapId = null;
      if (result.objectChanges) {
        for (const change of result.objectChanges) {
          if (change.type === 'created' && change.objectType && change.objectType.includes('KOLCap')) {
            kolCapId = change.objectId;
            break;
          }
        }
      }
      
      return {
        success: true,
        digest: result.digest,
        kol_cap_id: kolCapId,
        effects: result.effects,
        objectChanges: result.objectChanges
      };
    } catch (error) {
      console.error('❌ [SuiService] Error executing register KOL transaction:', error);
      throw error;
    }
  }

  /**
   * 準備建立Collection的交易 (返回待簽名交易)
   */
  async prepareCreateCollectionTransaction({ kol_address, name, symbol, description, max_supply, price_sui }) {
    try {
      console.log(`🎨 [SuiService] Preparing create collection transaction: ${name}`);
      
      const tx = new Transaction();
      
      // 設置發送者
      tx.setSender(kol_address);
      
      // 設置氣體費用預算
      tx.setGasBudget(process.env.MAX_GAS_BUDGET || 100000000);
      
      // 準備函數參數
      const args = [
        tx.pure.string(name),
        tx.pure.string(symbol),
        tx.pure.string(description),
        max_supply ? tx.pure.option('u64', max_supply) : tx.pure.option('u64', null),
        tx.pure.u64(this.suiToMist(price_sui))
      ];
      
      // 調用合約函數
      tx.moveCall({
        target: `${this.packageId}::${this.moduleName}::create_collection`,
        arguments: args
      });
      
      // 構建交易字節
      const txBytes = await tx.build({ client: this.client });
      
      console.log(`✅ [SuiService] Transaction prepared for collection: ${name}`);
      
      return {
        txBytes: Array.from(txBytes),
        digest: tx.getData().digest,
        sender: kol_address
      };
    } catch (error) {
      console.error('❌ [SuiService] Error preparing create collection transaction:', error);
      throw error;
    }
  }

  /**
   * 執行已簽名的建立Collection交易
   */
  async executeSignedCreateCollection(signedTransaction) {
    try {
      console.log(`⚡ [SuiService] Executing signed create collection transaction`);
      
      // 提交簽名後的交易到Sui網路
      const result = await this.client.executeTransactionBlock({
        transactionBlock: signedTransaction,
        options: {
          showEvents: true,
          showEffects: true,
          showObjectChanges: true,
        },
      });
      
      console.log(`✅ [SuiService] Transaction executed:`, result.digest);
      
      // 從事件中解析Collection ID
      let collectionId = null;
      if (result.events) {
        for (const event of result.events) {
          if (event.type.includes('CollectionCreated')) {
            collectionId = event.parsedJson?.collection_id || event.parsedJson?.id;
            break;
          }
        }
      }
      
      return {
        success: true,
        digest: result.digest,
        collection_id: collectionId,
        effects: result.effects,
        events: result.events
      };
    } catch (error) {
      console.error('❌ [SuiService] Error executing signed transaction:', error);
      throw error;
    }
  }

  /**
   * 鑄造NFT (需要私鑰簽名)
   * 注意：此方法目前返回模擬結果，實際環境需要私鑰簽名
   */
  async mintNFT({ user_address, collection_id }) {
    try {
      console.log(`⚡ [SuiService] Minting NFT for user: ${this.formatAddress(user_address)}`);
      console.log(`Collection ID: ${collection_id}`);
      
      // 注意：實際部署時需要配置私鑰來執行交易
      // 目前返回模擬結果，演示API流程
      
      const mockResult = {
        digest: `mock_mint_tx_${Date.now()}`,
        nft_id: `mock_nft_${Date.now()}`,
        status: 'success'
      };
      
      console.log(`✅ [SuiService] NFT minted (mock) for user: ${this.formatAddress(user_address)}`);
      
      // TODO: 實際實現需要以下步驟:
      // 1. 驗證Collection存在且可鑄造
      // 2. 準備鑄造交易參數
      // 3. 使用用戶私鑰或授權簽名交易
      // 4. 提交到Sui網路
      // 5. 等待交易確認
      // 6. 解析事件獲取NFT ID
      
      return mockResult;
    } catch (error) {
      console.error('❌ [SuiService] Error minting NFT:', error);
      throw error;
    }
  }
}

// 創建單例實例
const suiService = new SuiService();

module.exports = suiService;