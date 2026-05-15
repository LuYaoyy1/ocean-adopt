/* ============================================================
   蓝海守护 · 海洋动物领养独立站 - 核心脚本
   功能模块:
   1. 海洋动物数据库(异步加载 animals.json)
   2. 购物车管理(基于本地存储)
   3. 商品页交互(定制卡片 + 玩偶选购)
   4. 订单页流程(购物车 → 结算 → 支付 → 完成)
   5. 领养码与二维码生成
   6. 扫码查看页(动物详情 + 实时位置 + 保护日记)
   ============================================================ */


/* ============================================================
   一、数据库加载(异步)
   ============================================================ */

// 全局动物数据库,首次加载后缓存
let ANIMAL_DB = [];
let PLUSH_PRODUCTS = [];
// 加载状态:避免重复请求
let _loadPromise = null;

// 物种特征表:用于扫码页展示年龄、体长(JSON 中未直接给出)
const 物种特征 = {
    '绿海龟':       { 年龄区间: [20, 80],  成年体长: '1.5 米' },
    '宽吻海豚':     { 年龄区间: [5, 30],   成年体长: '4 米' },
    '大白鲨':       { 年龄区间: [20, 40],  成年体长: '5 米' },
    '帝企鹅':       { 年龄区间: [8, 20],   成年体长: '1.2 米' },
    '斑海豹':       { 年龄区间: [10, 30],  成年体长: '1.8 米' },
    '鹿角珊瑚':     { 年龄区间: [50, 500], 成年体长: '3 米' },
    '蓝鲸':         { 年龄区间: [15, 60],  成年体长: '30 米' },
    '普通章鱼':     { 年龄区间: [1, 3],    成年体长: '90 厘米' },
    '海月水母':     { 年龄区间: [0, 1],    成年体长: '40 厘米' },
    '克氏海马':     { 年龄区间: [2, 5],    成年体长: '15 厘米' },
    '公子小丑鱼':   { 年龄区间: [3, 6],    成年体长: '11 厘米' },
    '加州海狮':     { 年龄区间: [10, 25],  成年体长: '2.4 米' },
    '海獭':         { 年龄区间: [10, 23],  成年体长: '1.4 米' },
    '虎鲸':         { 年龄区间: [40, 80],  成年体长: '8 米' },
    '太平洋海象':   { 年龄区间: [20, 40],  成年体长: '3.5 米' },
    '鬼蝠鲼':       { 年龄区间: [20, 50],  成年体长: '7 米' },
    '蓝指海星':     { 年龄区间: [1, 35],   成年体长: '30 厘米' },
    '锦绣龙虾':     { 年龄区间: [5, 15],   成年体长: '50 厘米' },
    '公主海葵':     { 年龄区间: [10, 80],  成年体长: '40 厘米' },
    '鹦鹉螺':       { 年龄区间: [10, 20],  成年体长: '25 厘米' }
};

// 玩偶定价与标签池:按 ANIMAL_DB 顺序循环使用
const 玩偶价格池 = [129, 159, 199, 119, 139, 89, 219, 99, 79, 99, 89, 149, 129, 189, 169, 159, 79, 109, 89, 119];
const 玩偶标签池 = ['新品上市', '环保材质', '濒危关注', '亲子推荐', '热门款', '萌新到货',
                    '限量', '主理人推荐', '梦幻系列', '迷你款', '萌宠首选', '海洋大使',
                    '人气王', '霸气登场', '极地系列', '梦境款', '童趣首选', '红橙系列',
                    '柔软款', '收藏款'];

// 异步加载动物数据库
function loadAnimalDB() {
    if (ANIMAL_DB.length > 0) return Promise.resolve(ANIMAL_DB);
    if (_loadPromise) return _loadPromise;

    _loadPromise = fetch('animals.json')
        .then(响应 => {
            if (!响应.ok) throw new Error('数据库返回状态 ' + 响应.status);
            return 响应.json();
        })
        .then(数据 => {
            ANIMAL_DB = 数据.动物列表 || [];
            return ANIMAL_DB;
        })
        .catch(错误 => {
            console.error('动物数据库加载失败:', 错误);
            提示加载失败();
            return [];
        });

    return _loadPromise;
}

// 定制卡价格(可被 products.json 覆盖)
let CARD_PRICE = 99;
// products.json 中的原始商品列表(若存在)
let ADMIN_PRODUCTS = null;
// 后台上传的收款码:{ wechat: 'data:...', alipay: 'data:...' }
let PAYMENT_QR = null;
let _productOverridePromise = null;

// 异步尝试加载后台导出的 products.json
function loadProductOverride() {
    if (_productOverridePromise) return _productOverridePromise;

    _productOverridePromise = fetch('products.json')
        .then(响应 => {
            // 404 / 没文件等情况:静默回落,不报错
            if (!响应.ok) return null;
            return 响应.json();
        })
        .then(数据 => {
            if (数据 && Array.isArray(数据.商品列表)) {
                ADMIN_PRODUCTS = 数据.商品列表.filter(p => p.上架 !== false);
                console.log('[蓝海守护] 已加载后台商品库,共 ' + ADMIN_PRODUCTS.length + ' 项');
            }
            if (数据 && 数据.收款码 && (数据.收款码.wechat || 数据.收款码.alipay)) {
                PAYMENT_QR = 数据.收款码;
                console.log('[蓝海守护] 已加载收款码');
            }
            return ADMIN_PRODUCTS;
        })
        .catch(() => null);  // 加载失败也静默回落

    return _productOverridePromise;
}

// 根据 ADMIN_PRODUCTS 与 ANIMAL_DB 合并出最终 PLUSH_PRODUCTS / CARD_PRICE
function 构建商品列表() {
    const 类型标签 = { plush: '玩偶', package: '套餐' };

    if (ADMIN_PRODUCTS && ADMIN_PRODUCTS.length > 0) {
        // 优先用后台导出的商品
        const card = ADMIN_PRODUCTS.find(p => p.类型 === 'card');
        if (card) CARD_PRICE = card.价格;

        PLUSH_PRODUCTS = ADMIN_PRODUCTS
            .filter(p => p.类型 === 'plush' || p.类型 === 'package')
            .map(p => ({
                id: p.id,
                type: p.类型,
                animalId: null,
                emoji: p.图标 || '📦',
                image: p.图片 || '',
                name: p.名称,
                desc: p.描述 || '',
                price: p.价格,
                tag: 类型标签[p.类型] || '商品',
                stock: p.库存
            }));
    } else {
        // 回落:从动物数据库派生默认玩偶
        PLUSH_PRODUCTS = ANIMAL_DB.map((a, i) => ({
            id: 'plush-' + a.id,
            type: 'plush',
            animalId: a.id,
            emoji: a.图标,
            image: '',
            name: a.种类 + '毛绒玩偶',
            desc: a.最近活动,
            price: 玩偶价格池[i % 玩偶价格池.length],
            tag: 玩偶标签池[i % 玩偶标签池.length]
        }));
    }
}

// 数据加载失败时显示一个全局横幅提示
function 提示加载失败() {
    if (document.getElementById('db-error-banner')) return;
    const 横幅 = document.createElement('div');
    横幅.id = 'db-error-banner';
    横幅.className = 'fixed top-0 left-0 right-0 bg-red-500 text-white text-center py-3 z-[100] text-sm';
    横幅.innerHTML = '⚠️ 海洋动物数据库加载失败,请确认 animals.json 与本页面在同一目录,且通过 HTTP 访问(非 file:// 协议)';
    document.body.appendChild(横幅);
}

// 根据 id 查找动物档案
function 查找动物(id) {
    return ANIMAL_DB.find(a => a.id === id) || null;
}


/* ============================================================
   二、本地存储工具(购物车、订单、领养记录)
   ============================================================ */

function getCart() {
    try {
        return JSON.parse(localStorage.getItem('ocean_cart') || '[]');
    } catch (e) {
        return [];
    }
}

function setCart(cart) {
    localStorage.setItem('ocean_cart', JSON.stringify(cart));
    updateCartCount();
}

function getOrders() {
    try {
        return JSON.parse(localStorage.getItem('ocean_orders') || '{}');
    } catch (e) {
        return {};
    }
}

function getOrderByCode(code) {
    const orders = getOrders();
    return orders[code] || null;
}

function saveOrder(order) {
    const orders = getOrders();
    orders[order.code] = order;
    localStorage.setItem('ocean_orders', JSON.stringify(orders));
}

// 更新顶部导航购物车数量徽标
function updateCartCount() {
    const cart = getCart();
    const total = cart.reduce((sum, item) => sum + item.qty, 0);
    const badge = document.getElementById('cart-count');
    if (!badge) return;
    if (total > 0) {
        badge.textContent = total;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// 浮动提示
function showToast(text) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = text || toast.textContent;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 1800);
}


/* ============================================================
   三、首页动物预览(异步)
   ============================================================ */
async function renderAnimalPreview() {
    const wrap = document.getElementById('animal-preview');
    if (!wrap) return;
    await loadAnimalDB();
    // 首页只展示前 6 只
    wrap.innerHTML = ANIMAL_DB.slice(0, 6).map(a => `
        <a href="product.html" class="bg-white p-5 rounded-2xl shadow hover:shadow-xl text-center product-card">
            <div class="text-6xl mb-2">${a.图标}</div>
            <div class="font-bold text-ocean-900">${a.种类}</div>
            <div class="text-xs text-gray-500 mt-1">${a.保护区}</div>
        </a>
    `).join('');
}


/* ============================================================
   四、商品页(product.html)初始化
   ============================================================ */
async function initProductPage() {
    await loadAnimalDB();
    if (ANIMAL_DB.length === 0) return;

    // 尝试加载后台导出的商品库;不存在则静默回落到默认派生
    await loadProductOverride();
    构建商品列表();

    // 把定制卡价格写入页面
    const 价格元素 = document.getElementById('card-price');
    if (价格元素) 价格元素.textContent = '¥ ' + CARD_PRICE.toFixed(2);

    // 定制卡片状态:默认选第一只
    const state = {
        animal: ANIMAL_DB[0],
        name: '',
        receiver: '',
        message: ''
    };

    // ---- 4.1 渲染动物选择按钮(只显示前 12 种,避免太挤) ----
    const picker = document.getElementById('animal-picker');
    if (picker) {
        const 候选 = ANIMAL_DB.slice(0, 12);
        picker.innerHTML = 候选.map((a, i) => `
            <button data-id="${a.id}" class="animal-pick-btn ${i === 0 ? 'active' : ''} bg-ocean-50 border border-ocean-200 rounded-xl py-3 px-2 text-center">
                <div class="text-3xl">${a.图标}</div>
                <div class="text-xs mt-1">${a.种类}</div>
            </button>
        `).join('');
        picker.querySelectorAll('.animal-pick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                picker.querySelectorAll('.animal-pick-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.animal = 查找动物(btn.dataset.id);
                refreshPreview();
            });
        });
    }

    // ---- 4.2 输入框监听 ----
    const inputName = document.getElementById('input-name');
    const inputReceiver = document.getElementById('input-receiver');
    const inputMessage = document.getElementById('input-message');
    if (inputName) inputName.addEventListener('input', e => { state.name = e.target.value; refreshPreview(); });
    if (inputReceiver) inputReceiver.addEventListener('input', e => { state.receiver = e.target.value; refreshPreview(); });
    if (inputMessage) inputMessage.addEventListener('input', e => { state.message = e.target.value; refreshPreview(); });

    // ---- 4.3 刷新预览卡片 ----
    function refreshPreview() {
        const $ = id => document.getElementById(id);
        if ($('preview-animal')) $('preview-animal').textContent = state.animal.图标;
        if ($('preview-name')) $('preview-name').textContent = state.animal.种类 + (state.name ? ' · ' + state.name : '');
        if ($('preview-receiver')) $('preview-receiver').textContent = state.receiver || '朋友';
        if ($('preview-message')) $('preview-message').textContent = state.message || '愿这片蓝色,永远清澈';
    }

    // ---- 4.4 加入购物车(定制卡片) ----
    const addCustomBtn = document.getElementById('add-custom');
    if (addCustomBtn) {
        addCustomBtn.addEventListener('click', () => {
            const cart = getCart();
            cart.push({
                id: 'custom-' + Date.now(),
                type: 'custom',
                animalId: state.animal.id,
                emoji: state.animal.图标,
                name: state.animal.种类 + (state.name ? ' · ' + state.name : '') + ' 定制领养卡',
                customName: state.name,
                receiver: state.receiver || '朋友',
                message: state.message || '愿这片蓝色,永远清澈',
                price: CARD_PRICE,
                qty: 1
            });
            setCart(cart);
            showToast('✓ 已加入购物车');
        });
    }

    // ---- 4.5 渲染玩偶 + 套餐列表 ----
    const plushWrap = document.getElementById('plush-list');
    if (plushWrap) {
        if (PLUSH_PRODUCTS.length === 0) {
            plushWrap.innerHTML = '<div class="col-span-full text-center text-gray-500 py-12">暂无在售商品</div>';
        } else {
            plushWrap.innerHTML = PLUSH_PRODUCTS.map(p => {
                const 缺货 = typeof p.stock === 'number' && p.stock <= 0;
                return `
                <div class="bg-white rounded-2xl shadow product-card overflow-hidden">
                    <div class="aspect-square bg-gradient-to-br from-ocean-100 to-ocean-300 flex items-center justify-center relative">
                        ${p.image
                            ? `<img src="${p.image}" alt="${p.name}" class="w-full h-full object-cover">`
                            : `<span class="text-7xl">${p.emoji}</span>`}
                        <span class="absolute top-3 left-3 bg-white/90 text-ocean-700 text-xs px-2 py-1 rounded-full">${p.tag}</span>
                        ${缺货 ? '<div class="absolute inset-0 bg-black/40 flex items-center justify-center"><span class="text-white font-bold">已售罄</span></div>' : ''}
                    </div>
                    <div class="p-4">
                        <h3 class="font-bold text-ocean-900">${p.name}</h3>
                        <p class="text-xs text-gray-500 mt-1 line-clamp-2">${p.desc}</p>
                        <div class="flex items-center justify-between mt-3">
                            <span class="text-lg font-bold text-ocean-600">¥ ${p.price}</span>
                            <button data-id="${p.id}" ${缺货 ? 'disabled' : ''}
                                class="add-plush-btn ${缺货 ? 'bg-gray-300 cursor-not-allowed' : 'bg-ocean-500 hover:bg-ocean-600'} text-white text-sm px-4 py-1.5 rounded-full">
                                ${缺货 ? '售罄' : '加入'}
                            </button>
                        </div>
                    </div>
                </div>`;
            }).join('');

            plushWrap.querySelectorAll('.add-plush-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const p = PLUSH_PRODUCTS.find(x => x.id === btn.dataset.id);
                    const cart = getCart();
                    const exist = cart.find(x => x.id === p.id);
                    if (exist) {
                        exist.qty += 1;
                    } else {
                        cart.push({ ...p, qty: 1 });
                    }
                    setCart(cart);
                    showToast('✓ 已加入购物车');
                });
            });
        }
    }

    // ---- 4.6 Tab 切换 ----
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => {
                b.classList.remove('bg-ocean-500', 'text-white');
                b.classList.add('bg-white', 'text-ocean-700', 'border', 'border-ocean-300');
            });
            btn.classList.add('bg-ocean-500', 'text-white');
            btn.classList.remove('bg-white', 'text-ocean-700', 'border', 'border-ocean-300');
            document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
            document.getElementById('tab-' + target).classList.remove('hidden');
        });
    });

    // 初次渲染
    refreshPreview();
}


/* ============================================================
   五、订单页(order.html)初始化
   ============================================================ */
async function initOrderPage() {
    await loadAnimalDB();
    // 同步加载后台收款码(失败也无所谓,会回落到演示模式)
    await loadProductOverride();

    // ---- 5.1 渲染购物车 ----
    function renderCart() {
        const cart = getCart();
        const listEl = document.getElementById('cart-list');
        const emptyEl = document.getElementById('cart-empty');
        const footerEl = document.getElementById('cart-footer');

        if (cart.length === 0) {
            listEl.innerHTML = '';
            emptyEl.classList.remove('hidden');
            footerEl.classList.add('hidden');
            return;
        }
        emptyEl.classList.add('hidden');
        footerEl.classList.remove('hidden');

        listEl.innerHTML = cart.map((item, idx) => `
            <div class="bg-white rounded-2xl p-4 shadow flex items-center gap-4">
                <div class="w-20 h-20 bg-gradient-to-br from-ocean-100 to-ocean-300 rounded-xl flex items-center justify-center text-4xl shrink-0">
                    ${item.emoji}
                </div>
                <div class="flex-1 min-w-0">
                    <div class="font-bold text-ocean-900 truncate">${item.name}</div>
                    ${item.type === 'custom' ? `
                        <div class="text-xs text-gray-500 mt-1">致 ${item.receiver}:${item.message}</div>
                    ` : `
                        <div class="text-xs text-gray-500 mt-1 line-clamp-1">${item.desc || ''}</div>
                    `}
                    <div class="flex items-center justify-between mt-2">
                        <span class="font-bold text-ocean-600">¥ ${item.price}</span>
                        <div class="flex items-center gap-2">
                            ${item.type === 'plush' ? `
                                <button data-idx="${idx}" class="qty-minus w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-100">-</button>
                                <span class="text-sm w-6 text-center">${item.qty}</span>
                                <button data-idx="${idx}" class="qty-plus w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-100">+</button>
                            ` : `<span class="text-sm text-gray-500">× ${item.qty}</span>`}
                            <button data-idx="${idx}" class="remove-btn ml-3 text-red-500 text-sm hover:underline">删除</button>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
        document.getElementById('cart-total').textContent = '¥ ' + total.toFixed(2);

        listEl.querySelectorAll('.qty-plus').forEach(b => b.addEventListener('click', () => {
            const cart = getCart();
            cart[b.dataset.idx].qty++;
            setCart(cart);
            renderCart();
        }));
        listEl.querySelectorAll('.qty-minus').forEach(b => b.addEventListener('click', () => {
            const cart = getCart();
            if (cart[b.dataset.idx].qty > 1) cart[b.dataset.idx].qty--;
            setCart(cart);
            renderCart();
        }));
        listEl.querySelectorAll('.remove-btn').forEach(b => b.addEventListener('click', () => {
            const cart = getCart();
            cart.splice(b.dataset.idx, 1);
            setCart(cart);
            renderCart();
        }));
    }

    renderCart();

    // ---- 5.2 切换步骤视图 ----
    function showStep(step) {
        ['cart', 'checkout', 'success'].forEach(name => {
            const el = document.getElementById('view-' + name);
            if (el) el.classList.add('hidden');
        });
        const map = { 1: 'cart', 2: 'checkout', 3: 'success' };
        document.getElementById('view-' + map[step]).classList.remove('hidden');

        [1, 2, 3].forEach(i => {
            const item = document.getElementById('step-' + i);
            if (!item) return;
            item.classList.remove('active', 'done');
            if (i < step) item.classList.add('done');
            if (i === step) item.classList.add('active');
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ---- 5.3 进入结算页 ----
    document.getElementById('go-checkout').addEventListener('click', () => {
        const cart = getCart();
        if (cart.length === 0) return showToast('购物车为空');
        const summary = document.getElementById('checkout-summary');
        summary.innerHTML = cart.map(i => `
            <div class="flex justify-between">
                <span class="text-gray-700">${i.emoji} ${i.name} × ${i.qty}</span>
                <span class="font-medium">¥ ${(i.price * i.qty).toFixed(2)}</span>
            </div>
        `).join('');
        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
        document.getElementById('sum-goods').textContent = '¥ ' + total.toFixed(2);
        document.getElementById('sum-total').textContent = '¥ ' + total.toFixed(2);
        showStep(2);
    });

    document.getElementById('back-cart').addEventListener('click', () => showStep(1));

    // ---- 5.4 支付:有收款码走真实扫码模式,没有走演示模式 ----
    document.getElementById('go-pay').addEventListener('click', () => {
        const name = document.getElementById('buyer-name').value.trim();
        const phone = document.getElementById('buyer-phone').value.trim();
        const address = document.getElementById('buyer-address').value.trim();
        if (!name) return showToast('请填写姓名');
        if (!/^1\d{10}$/.test(phone)) return showToast('请填写正确的手机号');
        if (!address) return showToast('请填写收货地址');

        const cart = getCart();
        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
        const 支付方式 = document.querySelector('input[name="pay"]:checked').value;
        const 二维码 = PAYMENT_QR ? PAYMENT_QR[支付方式] : '';
        const buyer = { name, phone, address };

        if (二维码) {
            显示扫码支付弹窗(支付方式, 二维码, total, buyer);
        } else {
            显示演示支付弹窗(buyer);
        }
    });

    // ---- 5.4a 真实扫码支付弹窗 ----
    function 显示扫码支付弹窗(方式, 二维码, 金额, buyer) {
        const modal = document.getElementById('pay-modal');
        const 显示名 = 方式 === 'wechat' ? '微信' : '支付宝';
        const 图标 = 方式 === 'wechat' ? '💚' : '💙';
        const 边框色 = 方式 === 'wechat' ? 'border-green-400' : 'border-blue-400';
        const 按钮色 = 方式 === 'wechat' ? 'bg-green-500 hover:bg-green-600' : 'bg-blue-500 hover:bg-blue-600';

        modal.querySelector('.bg-white').innerHTML = `
            <div class="text-4xl mb-2">${图标}</div>
            <h3 class="font-bold text-lg mb-1">${显示名} 扫码支付</h3>
            <div class="text-3xl font-bold text-ocean-600 mb-4">¥ ${金额.toFixed(2)}</div>
            <div class="bg-white p-3 rounded-xl inline-block mb-4 border-4 ${边框色}">
                <img src="${二维码}" alt="${显示名}收款码" class="w-56 h-56 object-contain">
            </div>
            <p class="text-sm text-gray-700 mb-2">请打开 <strong>${显示名}</strong>,扫描上方二维码完成支付</p>
            <p class="text-xs text-orange-600 mb-5">⚠️ 完成支付后请点击下方按钮提交订单</p>
            <div class="grid grid-cols-2 gap-2">
                <button id="btn-cancel-pay" class="bg-gray-100 hover:bg-gray-200 py-3 rounded-full text-sm font-medium">
                    取消
                </button>
                <button id="btn-confirm-paid" class="${按钮色} text-white py-3 rounded-full text-sm font-medium">
                    我已完成付款
                </button>
            </div>
            <p class="text-xs text-gray-400 mt-3">订单将进入「待核对」状态,管理员核实到账后会通过短信/邮件通知您发货</p>
        `;
        modal.classList.remove('hidden');

        document.getElementById('btn-cancel-pay').addEventListener('click', () => {
            modal.classList.add('hidden');
        });
        document.getElementById('btn-confirm-paid').addEventListener('click', () => {
            modal.classList.add('hidden');
            // 用户自报已付款,订单初始状态为 pending(待管理员核对)
            finishOrder(buyer, 'pending');
        });
    }

    // ---- 5.4b 演示模式支付弹窗(没有收款码时回落) ----
    function 显示演示支付弹窗(buyer) {
        const modal = document.getElementById('pay-modal');
        modal.querySelector('.bg-white').innerHTML = `
            <div class="text-5xl mb-4 animate-pulse">💳</div>
            <h3 class="font-bold text-lg mb-2">支付处理中</h3>
            <p class="text-sm text-gray-600 mb-4">正在为您完成爱心捐助...</p>
            <div class="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div id="pay-progress" class="bg-ocean-500 h-2 rounded-full transition-all duration-300" style="width: 0%"></div>
            </div>
            <p class="text-xs text-gray-400 mt-3">本站为演示项目,不会发生真实扣款</p>
        `;
        modal.classList.remove('hidden');

        const bar = document.getElementById('pay-progress');
        let p = 0;
        const timer = setInterval(() => {
            p += 20;
            bar.style.width = p + '%';
            if (p >= 100) {
                clearInterval(timer);
                setTimeout(() => {
                    modal.classList.add('hidden');
                    finishOrder(buyer, 'paid');
                }, 400);
            }
        }, 300);
    }

    // ---- 5.5 完成订单:生成领养码、保存订单、显示二维码 ----
    function finishOrder(buyer, status) {
        const cart = getCart();
        const firstItem = cart[0];
        const animal = 查找动物(firstItem.animalId) || ANIMAL_DB[0];
        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

        // 生成领养码:种类 + 年月 + 4 位随机数字
        const code = generateAdoptionCode(animal);

        // 用户起的名字,若没起就用 JSON 中的默认名字
        const customName = (firstItem.customName && firstItem.customName.trim())
            ? animal.种类 + ' · ' + firstItem.customName.trim()
            : animal.种类 + ' · ' + animal.名字;

        const order = {
            code,
            buyer,
            animalId: animal.id,
            customName,
            items: cart,
            total,
            createdAt: Date.now(),
            status: status || 'paid'  // 真实扫码模式为 pending,演示模式为 paid
        };
        saveOrder(order);

        // 本地领养历史快捷入口
        const history = JSON.parse(localStorage.getItem('ocean_my_codes') || '[]');
        if (!history.includes(code)) {
            history.unshift(code);
            localStorage.setItem('ocean_my_codes', JSON.stringify(history.slice(0, 10)));
        }

        setCart([]);

        // 根据订单状态调整完成页标题
        const 成功视图 = document.getElementById('view-success');
        const 标题元素 = 成功视图.querySelector('h1');
        const 副标题元素 = 标题元素 ? 标题元素.nextElementSibling : null;
        const 图标容器 = 标题元素 ? 标题元素.previousElementSibling : null;
        if (order.status === 'pending') {
            if (图标容器) 图标容器.textContent = '⏳';
            if (标题元素) 标题元素.textContent = '订单已提交';
            if (副标题元素) 副标题元素.textContent = '请等待我们核对到账,核实后会通知您发货';
        } else {
            if (图标容器) 图标容器.textContent = '🎉';
            if (标题元素) 标题元素.textContent = '领养成功';
            if (副标题元素) 副标题元素.textContent = '感谢您为海洋送上的这份温柔';
        }

        // 填充成功页
        document.getElementById('success-emoji').textContent = animal.图标;
        document.getElementById('success-buyer').textContent = buyer.name;
        document.getElementById('success-animal').textContent = customName;
        document.getElementById('success-time').textContent = formatDate(order.createdAt);
        document.getElementById('success-code').textContent = code;

        // 生成二维码:跳转到 scan.html?code=xxx
        const url = window.location.origin + window.location.pathname.replace(/[^/]+$/, '') + 'scan.html?code=' + encodeURIComponent(code);
        document.getElementById('success-url').textContent = url;
        document.getElementById('go-scan-page').href = 'scan.html?code=' + encodeURIComponent(code);
        const qrEl = document.getElementById('qrcode');
        qrEl.innerHTML = '';
        new QRCode(qrEl, {
            text: url,
            width: 180,
            height: 180,
            colorDark: '#0c4a6e',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });

        showStep(3);
    }
}


/* ============================================================
   六、工具函数:领养码、时间格式化、随机数
   ============================================================ */

function generateAdoptionCode(animal) {
    const date = new Date();
    const ym = date.getFullYear().toString() + (date.getMonth() + 1).toString().padStart(2, '0');
    const chars = '0123456789';
    let rand = '';
    for (let i = 0; i < 4; i++) {
        rand += chars[Math.floor(Math.random() * chars.length)];
    }
    return animal.种类 + '-' + ym + '-' + rand;
}

function formatDate(ts) {
    const d = new Date(ts);
    const pad = n => n.toString().padStart(2, '0');
    return d.getFullYear() + '年' + pad(d.getMonth() + 1) + '月' + pad(d.getDate()) + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}


/* ============================================================
   七、扫码查看页(scan.html)
   ============================================================ */
async function initScanPage() {
    await loadAnimalDB();

    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code');

    if (codeFromUrl) {
        const order = getOrderByCode(codeFromUrl);
        if (order) {
            showDetail(order);
            return;
        }
    }

    showSearch();

    // 显示历史领养记录
    const history = JSON.parse(localStorage.getItem('ocean_my_codes') || '[]');
    if (history.length > 0) {
        document.getElementById('history-zone').classList.remove('hidden');
        const list = document.getElementById('history-list');
        list.innerHTML = history.map(code => {
            const o = getOrderByCode(code);
            if (!o) return '';
            const animal = 查找动物(o.animalId);
            const 图标 = animal ? animal.图标 : '🐚';
            return `
                <a href="scan.html?code=${encodeURIComponent(code)}" class="flex items-center justify-between bg-ocean-50 hover:bg-ocean-100 px-4 py-3 rounded-lg">
                    <div class="flex items-center gap-3">
                        <span class="text-2xl">${图标}</span>
                        <div>
                            <div class="font-medium text-ocean-900 text-sm">${o.customName}</div>
                            <div class="text-xs text-gray-500">${code}</div>
                        </div>
                    </div>
                    <span class="text-ocean-500 text-sm">查看 →</span>
                </a>
            `;
        }).join('');
    }

    // 查询按钮
    document.getElementById('query-btn').addEventListener('click', () => {
        const code = document.getElementById('code-input').value.trim();
        if (!code) return;
        const order = getOrderByCode(code);
        const err = document.getElementById('query-error');
        if (!order) {
            err.classList.remove('hidden');
            return;
        }
        err.classList.add('hidden');
        window.location.href = 'scan.html?code=' + encodeURIComponent(code);
    });
    document.getElementById('code-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') document.getElementById('query-btn').click();
    });
}

function showSearch() {
    document.getElementById('view-search').classList.remove('hidden');
    document.getElementById('view-detail').classList.add('hidden');
}

function showDetail(order) {
    document.getElementById('view-search').classList.add('hidden');
    document.getElementById('view-detail').classList.remove('hidden');

    const animal = 查找动物(order.animalId);
    if (!animal) {
        document.getElementById('detail-name').textContent = '动物档案丢失';
        return;
    }

    // 取物种特征(年龄、体长)
    const 特征 = 物种特征[animal.种类] || { 年龄区间: [1, 10], 成年体长: '—' };

    // 顶部基本信息
    document.getElementById('detail-emoji').textContent = animal.图标;
    document.getElementById('detail-name').textContent = order.customName;
    document.getElementById('detail-species').textContent = animal.种类 + ' · ' + animal.最近活动;
    document.getElementById('detail-age').textContent =
        Math.floor(randomBetween(特征.年龄区间[0], 特征.年龄区间[1])) + ' 岁';
    document.getElementById('detail-size').textContent = 特征.成年体长;
    document.getElementById('detail-code').textContent = order.code;

    // 右侧领养信息
    document.getElementById('info-buyer').textContent = order.buyer.name;
    document.getElementById('info-date').textContent = formatDate(order.createdAt);
    document.getElementById('info-donate').textContent = '¥ ' + (order.total * 0.8).toFixed(2);
    const days = Math.max(1, Math.floor((Date.now() - order.createdAt) / (24 * 3600 * 1000)));
    document.getElementById('info-days').textContent = days + ' 天';
    document.getElementById('info-actions').textContent = Math.max(1, Math.floor(days / 7) + 2);

    // 实时位置(基于 JSON 初始坐标小幅随机偏移)
    refreshLocation(animal);
    setInterval(() => refreshLocation(animal), 30000);

    // 地图标记点漂移
    setInterval(() => {
        const pin = document.getElementById('map-pin');
        if (!pin) return;
        pin.style.top = (30 + Math.random() * 40) + '%';
        pin.style.left = (30 + Math.random() * 40) + '%';
    }, 5000);

    // 保护日记:直接渲染 JSON 提供的成长日记
    renderDiary(animal);

    // 分享按钮:复制当前链接
    document.getElementById('share-btn').addEventListener('click', () => {
        const url = window.location.href;
        if (navigator.clipboard) {
            navigator.clipboard.writeText(url).then(() => showToast('✓ 链接已复制'));
        } else {
            const input = document.createElement('input');
            input.value = url;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            showToast('✓ 链接已复制');
        }
    });

    document.getElementById('back-search').addEventListener('click', () => {
        window.location.href = 'scan.html';
    });
}

// 刷新位置面板:每次调用产生轻微变化,模拟实时跟踪
function refreshLocation(animal) {
    const 位置 = animal.当前位置 || {};
    const baseLat = parseFloat(位置.纬度) || 0;
    const baseLng = parseFloat(位置.经度) || 0;
    const lat = (baseLat + (Math.random() - 0.5) * 0.1).toFixed(4);
    const lng = (baseLng + (Math.random() - 0.5) * 0.1).toFixed(4);

    document.getElementById('loc-area').textContent = 位置.海域 || animal.保护区;
    document.getElementById('loc-depth').textContent = 位置.水深 || '—';

    // 经纬度按南北/东西方向格式化展示
    const 纬度方向 = parseFloat(lat) >= 0 ? '北纬' : '南纬';
    const 经度方向 = parseFloat(lng) >= 0 ? '东经' : '西经';
    document.getElementById('loc-coords').textContent =
        纬度方向 + ' ' + Math.abs(parseFloat(lat)).toFixed(4) + '° / ' +
        经度方向 + ' ' + Math.abs(parseFloat(lng)).toFixed(4) + '°';

    const now = new Date();
    document.getElementById('loc-updated').textContent =
        now.getHours().toString().padStart(2, '0') + ':' +
        now.getMinutes().toString().padStart(2, '0') + ':' +
        now.getSeconds().toString().padStart(2, '0');
}

// 渲染保护日记:优先使用 JSON 提供的成长日记
function renderDiary(animal) {
    const list = document.getElementById('diary-list');
    const 日记 = (animal.成长日记 || []).slice();

    if (日记.length === 0) {
        list.innerHTML = '<p class="text-gray-500 text-center py-6">这位小伙伴还没有日记记录</p>';
        return;
    }

    // 给每条日记配一个图标(按顺序循环)
    const 图标池 = ['📝', '🌅', '📡', '🏥', '🌊', '👥', '🔔', '🌙', '⭐'];

    list.innerHTML = 日记.map((e, i) => `
        <div class="diary-item">
            <div class="flex items-center gap-2 mb-1">
                <span class="text-xl">${图标池[i % 图标池.length]}</span>
                <span class="font-bold text-ocean-900">${e.标题}</span>
                <span class="text-xs text-gray-500 ml-auto">${e.日期}</span>
            </div>
            <p class="text-sm text-gray-700 leading-relaxed pl-7">${e.内容}</p>
        </div>
    `).join('');
}
