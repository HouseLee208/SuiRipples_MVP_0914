module membership_nft::membership_nft {
    use sui::object::{Self, UID};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use sui::coin::{Self, Coin};
    use sui::sui::SUI;
    use sui::balance::{Self, Balance};
    use sui::dynamic_field as df;
    use sui::event;
    use sui::url::{Self, Url};
    use sui::display;
    use sui::package;
    use sui::table::{Self, Table};
    use std::string::{Self, String};
    use std::vector;

    // ===== 錯誤碼 =====
    const E_NOT_AUTHORIZED: u64 = 1;
    const E_INSUFFICIENT_PAYMENT: u64 = 2;
    const E_SOLD_OUT: u64 = 3;
    const E_INVALID_PRICE: u64 = 4;
    const E_COLLECTION_NOT_ACTIVE: u64 = 5;
    const E_TASK_AUTH_NOT_FOUND: u64 = 6;
    const E_INVALID_TASK_AUTH: u64 = 7;

    // ===== 結構定義 =====

    /// NFT系列信息
    public struct NFTCollection has key, store {
        id: UID,
        kol_address: address,
        name: String,
        symbol: String,
        description: String,
        price: u64,
        max_supply: u64,
        minted_count: u64,
        image_url: Url,
        member_benefits: String,
        is_active: bool,
        balance: Balance<SUI>,
        platform_balance: Balance<SUI>,
    }

    /// 會員NFT
    public struct MembershipNFT has key, store {
        id: UID,
        collection_id: ID,
        kol_address: address,
        name: String,
        token_id: u64,
        description: String,
        image_url: Url,
        member_benefits: String,
        mint_timestamp: u64,
    }

    /// 系統管理能力，用於創建新的NFT系列
    public struct KOLCap has key {
        id: UID,
        kol_address: address,
    }

    /// 任務授權 Token
    public struct TaskAuthToken has key, store {
        id: UID,
        task_id: String,
        kol_address: address,
        member_address: address,
    }

    /// 任務證明結構
    public struct TaskProof has store, copy, drop {
        task_id: String,
        task_url: String,
        is_liked: bool,
        is_commented: bool,
        is_subscribed: bool,
        reward_points: u64,
        verification_time: u64,
    }

    /// 全域任務管理器（共享物件）
    public struct GlobalTaskManager has key {
        id: UID,
        // 儲存所有完成的任務：member_address -> nft_id -> task_id -> TaskProof
        member_tasks: Table<address, Table<ID, Table<String, TaskProof>>>,
        // 儲存會員總積分：member_address -> nft_id -> total_points
        member_points: Table<address, Table<ID, u64>>,
    }

    /// 一次性見證結構，用於初始化
    public struct MEMBERSHIP_NFT has drop {}

    // ===== 事件定義 =====

    /// 新系列創建事件
    public struct CollectionCreated has copy, drop {
        collection_id: ID,
        kol_address: address,
        name: String,
        symbol: String,
        max_supply: u64,
        price: u64,
    }

    /// NFT鑄造與分潤事件
    public struct NFTMintedWithFee has copy, drop {
        nft_id: ID,
        collection_id: ID,
        buyer: address,
        kol_address: address,
        total_paid: u64,
        platform_fee: u64,
        kol_revenue: u64,
    }
    
    /// 用戶提交任務授權事件
    public struct TaskAuthSubmitted has copy, drop {
        auth_token_id: ID,
        task_id: String,
        kol_address: address,
        member_address: address,
    }

    /// 任務狀態更新事件
    public struct TaskStatusUpdated has copy, drop {
        nft_id: ID,
        task_id: String,
        kol_address: address,
        member_address: address,
        is_liked: bool,
        is_commented: bool,
        is_subscribed: bool,
        reward_points: u64,
    }

    // ===== 初始化函數 =====
    fun init(otw: MEMBERSHIP_NFT, ctx: &mut TxContext) {
        let keys = vector[
            string::utf8(b"name"),
            string::utf8(b"description"),
            string::utf8(b"image_url"),
            string::utf8(b"kol_address"),
            string::utf8(b"member_benefits"),
            string::utf8(b"collection_id"),
        ];
        let values = vector[
            string::utf8(b"{name}"),
            string::utf8(b"{description}"),
            string::utf8(b"{image_url}"),
            string::utf8(b"{kol_address}"),
            string::utf8(b"{member_benefits}"),
            string::utf8(b"{collection_id}"),
        ];
        let publisher = package::claim(otw, ctx);
        let mut display = display::new_with_fields<MembershipNFT>(&publisher, keys, values, ctx);
        display::update_version(&mut display);
        
        transfer::public_transfer(publisher, tx_context::sender(ctx));
        transfer::public_transfer(display, tx_context::sender(ctx));
    }

    // ===== KOL管理功能 =====
    entry fun register_kol(ctx: &mut TxContext) {
        let kol_cap = KOLCap {
            id: object::new(ctx),
            kol_address: tx_context::sender(ctx),
        };
        transfer::transfer(kol_cap, tx_context::sender(ctx));
    }

    public fun create_collection(
        _kol_cap: &KOLCap,
        name: String,
        symbol: String,
        description: String,
        price: u64,
        max_supply: u64,
        image_url: vector<u8>,
        member_benefits: String,
        ctx: &mut TxContext
    ): NFTCollection {
        assert!(price > 0, E_INVALID_PRICE);
        let collection_id = object::new(ctx);
        let collection_uid = object::uid_to_inner(&collection_id);
        
        let collection = NFTCollection {
            id: collection_id,
            kol_address: tx_context::sender(ctx),
            name,
            symbol,
            description,
            price,
            max_supply,
            minted_count: 0,
            image_url: url::new_unsafe_from_bytes(image_url),
            member_benefits,
            is_active: true,
            balance: balance::zero(),
            platform_balance: balance::zero(),
        };
        
        event::emit(CollectionCreated {
            collection_id: collection_uid,
            kol_address: tx_context::sender(ctx),
            name: collection.name,
            symbol: collection.symbol,
            max_supply,
            price,
        });
        collection
    }

    // ===== 用戶購買功能 =====
    
    /// Entry function for public minting - automatically transfers NFT to caller
    entry fun public_mint_nft(
        collection: &mut NFTCollection,
        payment: Coin<SUI>,
        ctx: &mut TxContext
    ) {
        let nft = mint_nft(collection, payment, ctx);
        transfer::public_transfer(nft, tx_context::sender(ctx));
    }
    
    /// Entry function for KOL collection creation - shares Collection for public access
    entry fun public_create_collection(
        _kol_cap: &KOLCap,
        name: String,
        symbol: String,
        description: String,
        price: u64,
        max_supply: u64,
        image_url: vector<u8>,
        member_benefits: String,
        ctx: &mut TxContext
    ) {
        let collection = create_collection(_kol_cap, name, symbol, description, price, max_supply, image_url, member_benefits, ctx);
        transfer::share_object(collection);
    }
    
    public fun mint_nft(
        collection: &mut NFTCollection,
        payment: Coin<SUI>,
        ctx: &mut TxContext
    ): MembershipNFT {
        assert!(collection.is_active, E_COLLECTION_NOT_ACTIVE);
        assert!(collection.minted_count < collection.max_supply, E_SOLD_OUT);
        let payment_value = coin::value(&payment);
        assert!(payment_value >= collection.price, E_INSUFFICIENT_PAYMENT);

        // 15%平台手續費，85%給KOL
        let platform_fee = payment_value * 1500 / 10000;
        let kol_revenue = payment_value - platform_fee;
        
        let mut payment_balance = coin::into_balance(payment);
        let platform_balance = balance::split(&mut payment_balance, platform_fee);
        
        balance::join(&mut collection.balance, payment_balance);
        balance::join(&mut collection.platform_balance, platform_balance);

        collection.minted_count = collection.minted_count + 1;
        let token_id = collection.minted_count;

        let nft_id = object::new(ctx);
        let nft_uid = object::uid_to_inner(&nft_id);
        
        let nft = MembershipNFT {
            id: nft_id,
            collection_id: object::uid_to_inner(&collection.id),
            kol_address: collection.kol_address,
            name: collection.name,
            token_id,
            description: collection.description,
            image_url: collection.image_url,
            member_benefits: collection.member_benefits,
            mint_timestamp: tx_context::epoch_timestamp_ms(ctx),
        };

        event::emit(NFTMintedWithFee {
            nft_id: nft_uid,
            collection_id: object::uid_to_inner(&collection.id),
            buyer: tx_context::sender(ctx),
            kol_address: collection.kol_address,
            total_paid: payment_value,
            platform_fee,
            kol_revenue,
        });
        nft
    }

    // ===== KOL收益管理 =====
    public fun withdraw_earnings(
        _kol_cap: &KOLCap,
        collection: &mut NFTCollection,
        amount: u64,
        ctx: &mut TxContext
    ): Coin<SUI> {
        assert!(collection.kol_address == tx_context::sender(ctx), E_NOT_AUTHORIZED);
        let withdrawn_balance = balance::split(&mut collection.balance, amount);
        coin::from_balance(withdrawn_balance, ctx)
    }
    
    /// Entry function for KOL to withdraw earnings - automatically transfers SUI to caller
    entry fun public_withdraw_earnings(
        _kol_cap: &KOLCap,
        collection: &mut NFTCollection,
        amount: u64,
        ctx: &mut TxContext
    ) {
        let earnings = withdraw_earnings(_kol_cap, collection, amount, ctx);
        transfer::public_transfer(earnings, tx_context::sender(ctx));
    }

    public fun admin_withdraw_platform_earnings(
        collection: &mut NFTCollection,
        ctx: &mut TxContext
    ): Coin<SUI> {
        let total_balance = balance::withdraw_all(&mut collection.platform_balance);
        coin::from_balance(total_balance, ctx)
    }
    
    /// Entry function for admin to withdraw platform earnings - automatically transfers SUI to caller
    entry fun public_admin_withdraw_platform_earnings(
        collection: &mut NFTCollection,
        ctx: &mut TxContext
    ) {
        let earnings = admin_withdraw_platform_earnings(collection, ctx);
        transfer::public_transfer(earnings, tx_context::sender(ctx));
    }

    // ===== 任務授權與批量更新功能 =====

    /// 用戶提交任務授權
    public fun submit_task_auth(
        _member_nft: &MembershipNFT,
        kol_address: address,
        task_id: String,
        ctx: &mut TxContext
    ): TaskAuthToken {
        let token = TaskAuthToken {
            id: object::new(ctx),
            task_id,
            kol_address,
            member_address: tx_context::sender(ctx),
        };
        
        event::emit(TaskAuthSubmitted {
            auth_token_id: object::uid_to_inner(&token.id),
            task_id: token.task_id,
            kol_address: token.kol_address,
            member_address: token.member_address,
        });

        token
    }

    /// Entry function for user to submit task auth and send to KOL - automatically transfers TaskAuthToken to KOL
    entry fun public_submit_task_auth(
        _member_nft: &MembershipNFT,
        kol_address: address,
        task_id: String,
        ctx: &mut TxContext
    ) {
        let token = submit_task_auth(_member_nft, kol_address, task_id, ctx);
        transfer::public_transfer(token, kol_address);
    }

    /// KOL 核准單一任務並更新 NFT
    public fun approve_and_update_task(
        kol_cap: &KOLCap,
        auth_token: TaskAuthToken,
        member_nft: &mut MembershipNFT,
        task_data: TaskProof,
        ctx: &mut TxContext
    ) {
        // 驗證授權 Token 屬於這個 KOL
        assert!(auth_token.kol_address == kol_cap.kol_address, E_NOT_AUTHORIZED);
        
        // 更新 NFT 的動態欄位
        let mut key = string::utf8(b"task_");
        string::append(&mut key, task_data.task_id);
        
        if (df::exists_(&member_nft.id, key)) {
            df::remove<String, TaskProof>(&mut member_nft.id, key);
        };
        df::add(&mut member_nft.id, key, task_data);

        // 更新會員總積分
        let total_points_key = string::utf8(b"total_points");
        let current_points = if (df::exists_(&member_nft.id, total_points_key)) {
            df::remove<String, u64>(&mut member_nft.id, total_points_key)
        } else { 0 };
        df::add(&mut member_nft.id, total_points_key, current_points + task_data.reward_points);
        
        // 發出任務狀態更新事件
        event::emit(TaskStatusUpdated {
            nft_id: object::uid_to_inner(&member_nft.id),
            task_id: task_data.task_id,
            kol_address: kol_cap.kol_address,
            member_address: auth_token.member_address,
            is_liked: task_data.is_liked,
            is_commented: task_data.is_commented,
            is_subscribed: task_data.is_subscribed,
            reward_points: task_data.reward_points,
        });

        // 銷毀授權 Token
        let TaskAuthToken { id, task_id: _, kol_address: _, member_address: _ } = auth_token;
        object::delete(id);
    }

    /// Entry function for KOL to approve and update task - automatically handles all operations
    entry fun public_approve_and_update_task(
        kol_cap: &KOLCap,
        auth_token: TaskAuthToken,
        member_nft: &mut MembershipNFT,
        task_id: String,
        task_url: String,
        is_liked: bool,
        is_commented: bool,
        is_subscribed: bool,
        reward_points: u64,
        ctx: &mut TxContext
    ) {
        let task_data = TaskProof {
            task_id,
            task_url,
            is_liked,
            is_commented,
            is_subscribed,
            reward_points,
            verification_time: tx_context::epoch_timestamp_ms(ctx),
        };

        approve_and_update_task(kol_cap, auth_token, member_nft, task_data, ctx);
    }

    // ===== 查詢函數 =====
    public fun get_collection_info(collection: &NFTCollection): (String, u64, u64, u64, bool) {
        (collection.name, collection.price, collection.max_supply, collection.minted_count, collection.is_active)
    }

    public fun get_nft_info(nft: &MembershipNFT): (String, u64, address, String) {
        (nft.name, nft.token_id, nft.kol_address, nft.member_benefits)
    }

    // ===== V2 任務管理系統（解決物件所有權問題）=====

    /// V2 任務管理器 - 初始化函數
    entry fun create_global_task_manager(ctx: &mut TxContext) {
        let manager = GlobalTaskManager {
            id: object::new(ctx),
            member_tasks: table::new(ctx),
            member_points: table::new(ctx),
        };
        transfer::share_object(manager);
    }

    /// V2 KOL 批准任務（使用NFT ID而非直接操作NFT）
    public fun approve_task_v2(
        kol_cap: &KOLCap,
        auth_token: TaskAuthToken,
        nft_id: ID,
        task_manager: &mut GlobalTaskManager,
        task_data: TaskProof,
        ctx: &mut TxContext
    ) {
        // 驗證授權 Token 屬於這個 KOL
        assert!(auth_token.kol_address == kol_cap.kol_address, E_NOT_AUTHORIZED);

        let member_address = auth_token.member_address;

        // 確保會員任務表存在
        if (!table::contains(&task_manager.member_tasks, member_address)) {
            table::add(&mut task_manager.member_tasks, member_address, table::new(ctx));
        };

        // 確保該 NFT 的任務表存在
        let member_task_table = table::borrow_mut(&mut task_manager.member_tasks, member_address);
        if (!table::contains(member_task_table, nft_id)) {
            table::add(member_task_table, nft_id, table::new(ctx));
        };

        // 記錄任務完成資料
        let nft_task_table = table::borrow_mut(member_task_table, nft_id);
        if (table::contains(nft_task_table, task_data.task_id)) {
            table::remove(nft_task_table, task_data.task_id);
        };
        table::add(nft_task_table, task_data.task_id, task_data);

        // 更新會員總積分
        if (!table::contains(&task_manager.member_points, member_address)) {
            table::add(&mut task_manager.member_points, member_address, table::new(ctx));
        };

        let member_point_table = table::borrow_mut(&mut task_manager.member_points, member_address);
        let current_points = if (table::contains(member_point_table, nft_id)) {
            table::remove(member_point_table, nft_id)
        } else { 0 };
        table::add(member_point_table, nft_id, current_points + task_data.reward_points);

        // 發出任務狀態更新事件
        event::emit(TaskStatusUpdated {
            nft_id,
            task_id: task_data.task_id,
            kol_address: kol_cap.kol_address,
            member_address,
            is_liked: task_data.is_liked,
            is_commented: task_data.is_commented,
            is_subscribed: task_data.is_subscribed,
            reward_points: task_data.reward_points,
        });

        // 銷毀授權 Token
        let TaskAuthToken { id, task_id: _, kol_address: _, member_address: _ } = auth_token;
        object::delete(id);
    }

    /// Entry function for V2 KOL task approval
    entry fun public_approve_task_v2(
        kol_cap: &KOLCap,
        auth_token: TaskAuthToken,
        nft_id: ID,
        task_manager: &mut GlobalTaskManager,
        task_id: String,
        task_url: String,
        is_liked: bool,
        is_commented: bool,
        is_subscribed: bool,
        reward_points: u64,
        ctx: &mut TxContext
    ) {
        let task_data = TaskProof {
            task_id,
            task_url,
            is_liked,
            is_commented,
            is_subscribed,
            reward_points,
            verification_time: tx_context::epoch_timestamp_ms(ctx),
        };

        approve_task_v2(kol_cap, auth_token, nft_id, task_manager, task_data, ctx);
    }

    /// 查詢會員某個NFT的所有任務
    public fun get_member_nft_tasks(
        task_manager: &GlobalTaskManager,
        member_address: address,
        nft_id: ID
    ): vector<TaskProof> {
        let mut tasks = vector::empty<TaskProof>();

        if (!table::contains(&task_manager.member_tasks, member_address)) {
            return tasks
        };

        let member_task_table = table::borrow(&task_manager.member_tasks, member_address);
        if (!table::contains(member_task_table, nft_id)) {
            return tasks
        };

        // 注意: 實際實現中可能需要遍歷table的所有key，這裡簡化處理
        tasks
    }

    /// 查詢會員某個NFT的總積分
    public fun get_member_nft_points(
        task_manager: &GlobalTaskManager,
        member_address: address,
        nft_id: ID
    ): u64 {
        if (!table::contains(&task_manager.member_points, member_address)) {
            return 0
        };

        let member_point_table = table::borrow(&task_manager.member_points, member_address);
        if (!table::contains(member_point_table, nft_id)) {
            return 0
        };

        *table::borrow(member_point_table, nft_id)
    }
}
