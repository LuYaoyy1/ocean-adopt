/* ============================================================
   蓝海守护 · 海洋动物领养独立站 - 核心脚本
   功能模块:
   1. 海洋动物与玩偶数据
   2. 购物车管理(基于本地存储)
   3. 商品页交互(定制卡片 + 玩偶选购)
   4. 订单页流程(购物车 → 结算 → 支付 → 完成)
   5. 领养码与二维码生成
   6. 扫码查看页(动物详情 + 实时位置 + 保护日记)
   ============================================================ */


/* ============================================================
   一、数据定义
   ============================================================ */

// 海洋动物列表:每种动物的中文名、表情、物种、习性等
const ANIMALS = [
    {
        id: 'whale',
        emoji: '🐋',
        name: '蓝鲸',
        species: '蓝鲸 / 须鲸科',
        sizeRange: ['25 米', '30 米'],
        ageRange: [15, 60],
        area: '太平洋深海海域',
        depthRange: [200, 500],
        desc: '世界上现存最大的动物,温柔而孤独的歌者。'
    },
    {
        id: 'dolphin',
        emoji: '🐬',
        name: '海豚',
        species: '宽吻海豚 / 海豚科',
        sizeRange: ['2.5 米', '4 米'],
        ageRange: [5, 30],
        area: '南海近岸海域',
        depthRange: [10, 80],
        desc: '智慧而活泼,海上最爱与人类做朋友的精灵。'
    },
    {
        id: 'turtle',
        emoji: '🐢',
        name: '海龟',
        species: '绿海龟 / 海龟科',
        sizeRange: ['1.2 米', '1.5 米'],
        ageRange: [20, 80],
        area: '西沙群岛海域',
        depthRange: [5, 60],
        desc: '海洋中的长寿老者,千里洄游只为回到出生的沙滩。'
    },
    {
        id: 'seahorse',
        emoji: '🐠',
        name: '海马',
        species: '克氏海马',
        sizeRange: ['8 厘米', '15 厘米'],
        ageRange: [2, 5],
        area: '珊瑚礁浅滩',
        depthRange: [2, 20],
        desc: '由雄性孕育后代的奇妙物种,小而坚韧。'
    },
    {
        id: 'octopus',
        emoji: '🐙',
        name: '章鱼',
        species: '普通章鱼',
        sizeRange: ['30 厘米', '90 厘米'],
        ageRange: [1, 4],
        area: '岩礁海底',
        depthRange: [10, 100],
        desc: '海洋中的智者,拥有三颗心脏的伪装大师。'
    },
    {
        id: 'clownfish',
        emoji: '🐡',
        name: '小丑鱼',
        species: '公子小丑鱼',
        sizeRange: ['6 厘米', '11 厘米'],
        ageRange: [2, 6],
        area: '热带珊瑚海',
        depthRange: [1, 15],
        desc: '与海葵共生的可爱小家伙,色彩斑斓。'
    }
];

// 玩偶商品列表:基于动物,但作为可销售商品
const PLUSH_PRODUCTS = ANIMALS.map((a, i) => ({
    id: 'plush-' + a.id,
    type: 'plush',
    animalId: a.id,
    emoji: a.emoji,
    name: a.name + '毛绒玩偶',
    desc: a.desc,
    price: [129, 159, 139, 89, 119, 79][i] || 99,
    tag: ['新品上市', '环保材质', '濒危关注', '限量', '热门款', '萌新到货'][i]
}));


/* ============================================================
   二、本地存储工具(购物车、订单、领养记录)
   ============================================================ */

// 读取购物车
function getCart() {
    try {
        return JSON.parse(localStorage.getItem('ocean_cart') || '[]');
    } catch (e) {
        return [];
    }
}

// 保存购物车
function setCart(cart) {
    localStorage.setItem('ocean_cart', JSON.stringify(cart));
    updateCartCount();
}

// 读取全部订单
function getOrders() {
    try {
        return JSON.parse(localStorage.getItem('ocean_orders') || '{}');
    } catch (e) {
        return {};
    }
}

// 按领养码读取单个订单
function getOrderByCode(code) {
    const orders = getOrders();
    return orders[code] || null;
}

// 保存一笔新订单(以领养码为键)
function saveOrder(order) {
    const orders = getOrders();
    orders[order.code] = order;
    localStorage.setItem('ocean_orders', JSON.stringify(orders));
}

// 更新顶部导航的购物车数量徽标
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

// 显示浮动提示
function showToast(text) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = text || toast.textContent;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 1800);
}


/* ============================================================
   三、首页渲染(动物预览)
   ============================================================ */
function renderAnimalPreview() {
    const wrap = document.getElementById('animal-preview');
    if (!wrap) return;
    wrap.innerHTML = ANIMALS.map(a => `
        <a href="product.html" class="bg-white p-5 rounded-2xl shadow hover:shadow-xl text-center product-card">
            <div class="text-6xl mb-2">${a.emoji}</div>
            <div class="font-bold text-ocean-900">${a.name}</div>
            <div class="text-xs text-gray-500 mt-1">${a.area}</div>
        </a>
    `).join('');
}


/* ============================================================
   四、商品页(product.html)初始化
   ============================================================ */
function initProductPage() {
    // 当前定制卡片状态
    const state = {
        animal: ANIMALS[0],
        name: '',
        receiver: '',
        message: ''
    };

    // ---- 4.1 渲染动物选择按钮 ----
    const picker = document.getElementById('animal-picker');
    if (picker) {
        picker.innerHTML = ANIMALS.map((a, i) => `
            <button data-id="${a.id}" class="animal-pick-btn ${i === 0 ? 'active' : ''} bg-ocean-50 border border-ocean-200 rounded-xl py-3 px-2 text-center">
                <div class="text-3xl">${a.emoji}</div>
                <div class="text-xs mt-1">${a.name}</div>
            </button>
        `).join('');
        picker.querySelectorAll('.animal-pick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                picker.querySelectorAll('.animal-pick-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.animal = ANIMALS.find(a => a.id === btn.dataset.id);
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
        if ($('preview-animal')) $('preview-animal').textContent = state.animal.emoji;
        if ($('preview-name')) $('preview-name').textContent = state.animal.name + (state.name ? ' · ' + state.name : '');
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
                emoji: state.animal.emoji,
                name: state.animal.name + (state.name ? ' · ' + state.name : '') + ' 定制领养卡',
                receiver: state.receiver || '朋友',
                message: state.message || '愿这片蓝色,永远清澈',
                price: 99,
                qty: 1
            });
            setCart(cart);
            showToast('✓ 已加入购物车');
        });
    }

    // ---- 4.5 渲染玩偶列表 ----
    const plushWrap = document.getElementById('plush-list');
    if (plushWrap) {
        plushWrap.innerHTML = PLUSH_PRODUCTS.map(p => `
            <div class="bg-white rounded-2xl shadow product-card overflow-hidden">
                <div class="aspect-square bg-gradient-to-br from-ocean-100 to-ocean-300 flex items-center justify-center relative">
                    <span class="text-7xl">${p.emoji}</span>
                    <span class="absolute top-3 left-3 bg-white/90 text-ocean-700 text-xs px-2 py-1 rounded-full">${p.tag}</span>
                </div>
                <div class="p-4">
                    <h3 class="font-bold text-ocean-900">${p.name}</h3>
                    <p class="text-xs text-gray-500 mt-1 line-clamp-2">${p.desc}</p>
                    <div class="flex items-center justify-between mt-3">
                        <span class="text-lg font-bold text-ocean-600">¥ ${p.price}</span>
                        <button data-id="${p.id}" class="add-plush-btn bg-ocean-500 hover:bg-ocean-600 text-white text-sm px-4 py-1.5 rounded-full">
                            加入
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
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
   购物车 → 结算 → 支付 → 完成 四步流程
   ============================================================ */
function initOrderPage() {
    let currentOrder = null;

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
                        <div class="text-xs text-gray-500 mt-1">${item.desc || ''}</div>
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

        // 合计
        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
        document.getElementById('cart-total').textContent = '¥ ' + total.toFixed(2);

        // 数量加减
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

        // 更新步骤指示器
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
        // 渲染订单摘要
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

    // 返回购物车
    document.getElementById('back-cart').addEventListener('click', () => showStep(1));

    // ---- 5.4 模拟支付 ----
    document.getElementById('go-pay').addEventListener('click', () => {
        // 基本表单校验
        const name = document.getElementById('buyer-name').value.trim();
        const phone = document.getElementById('buyer-phone').value.trim();
        const address = document.getElementById('buyer-address').value.trim();
        if (!name) return showToast('请填写姓名');
        if (!/^1\d{10}$/.test(phone)) return showToast('请填写正确的手机号');
        if (!address) return showToast('请填写收货地址');

        // 打开支付弹窗,模拟进度条
        const modal = document.getElementById('pay-modal');
        const bar = document.getElementById('pay-progress');
        modal.classList.remove('hidden');
        bar.style.width = '0%';
        let p = 0;
        const timer = setInterval(() => {
            p += 20;
            bar.style.width = p + '%';
            if (p >= 100) {
                clearInterval(timer);
                setTimeout(() => {
                    modal.classList.add('hidden');
                    finishOrder({ name, phone, address });
                }, 400);
            }
        }, 300);
    });

    // ---- 5.5 完成订单:生成领养码、保存订单、显示二维码 ----
    function finishOrder(buyer) {
        const cart = getCart();
        // 取第一项的动物作为领养主对象(若购物车含多项,以首项为主)
        const firstItem = cart[0];
        const animal = ANIMALS.find(a => a.id === firstItem.animalId) || ANIMALS[0];
        const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

        // 生成领养码:动物中文名 + 年月 + 4 位随机
        const code = generateAdoptionCode(animal);

        const order = {
            code,
            buyer,
            animalId: animal.id,
            animalName: animal.name,
            animalEmoji: animal.emoji,
            customName: firstItem.type === 'custom' ? firstItem.name : animal.name,
            items: cart,
            total,
            createdAt: Date.now(),
            // 模拟初始位置(从动物默认习性中取)
            location: pickInitialLocation(animal)
        };
        saveOrder(order);

        // 同时记录本地领养历史,便于后续在扫码页快捷查看
        const history = JSON.parse(localStorage.getItem('ocean_my_codes') || '[]');
        if (!history.includes(code)) {
            history.unshift(code);
            localStorage.setItem('ocean_my_codes', JSON.stringify(history.slice(0, 10)));
        }

        // 清空购物车
        setCart([]);

        // 填充成功页
        document.getElementById('success-emoji').textContent = animal.emoji;
        document.getElementById('success-buyer').textContent = buyer.name;
        document.getElementById('success-animal').textContent = order.customName;
        document.getElementById('success-time').textContent = formatDate(order.createdAt);
        document.getElementById('success-code').textContent = code;

        // 生成二维码:扫码后跳转到 scan.html?code=xxx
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

        currentOrder = order;
        showStep(3);
    }
}


/* ============================================================
   六、领养码生成与时间格式化工具
   ============================================================ */

// 生成专属领养码:中文名拼音首字符占位,这里直接用中文动物名 + 年月 + 4 位随机
function generateAdoptionCode(animal) {
    const date = new Date();
    const ym = date.getFullYear().toString() + (date.getMonth() + 1).toString().padStart(2, '0');
    const chars = '0123456789';
    let rand = '';
    for (let i = 0; i < 4; i++) {
        rand += chars[Math.floor(Math.random() * chars.length)];
    }
    return animal.name + '-' + ym + '-' + rand;
}

// 时间戳转人类可读
function formatDate(ts) {
    const d = new Date(ts);
    const pad = n => n.toString().padStart(2, '0');
    return d.getFullYear() + '年' + pad(d.getMonth() + 1) + '月' + pad(d.getDate()) + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

// 取动物的一个初始随机位置:水深、坐标
function pickInitialLocation(animal) {
    const depth = randomBetween(animal.depthRange[0], animal.depthRange[1]);
    // 围绕大致海域生成一个伪随机经纬度
    const lat = (10 + Math.random() * 20).toFixed(4);
    const lng = (110 + Math.random() * 30).toFixed(4);
    return {
        area: animal.area,
        depth: depth.toFixed(0) + ' 米',
        lat, lng
    };
}

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}


/* ============================================================
   七、扫码查看页(scan.html)
   ============================================================ */
function initScanPage() {
    // 解析 URL 中的领养码
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code');

    if (codeFromUrl) {
        const order = getOrderByCode(codeFromUrl);
        if (order) {
            showDetail(order);
            return;
        }
    }

    // 没有领养码或找不到订单,显示查询界面
    showSearch();

    // 显示历史领养记录
    const history = JSON.parse(localStorage.getItem('ocean_my_codes') || '[]');
    if (history.length > 0) {
        document.getElementById('history-zone').classList.remove('hidden');
        const list = document.getElementById('history-list');
        list.innerHTML = history.map(code => {
            const o = getOrderByCode(code);
            if (!o) return '';
            return `
                <a href="scan.html?code=${encodeURIComponent(code)}" class="flex items-center justify-between bg-ocean-50 hover:bg-ocean-100 px-4 py-3 rounded-lg">
                    <div class="flex items-center gap-3">
                        <span class="text-2xl">${o.animalEmoji}</span>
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
        // 跳转到带参链接
        window.location.href = 'scan.html?code=' + encodeURIComponent(code);
    });
    document.getElementById('code-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') document.getElementById('query-btn').click();
    });
}

// 显示查询界面
function showSearch() {
    document.getElementById('view-search').classList.remove('hidden');
    document.getElementById('view-detail').classList.add('hidden');
}

// 显示领养详情
function showDetail(order) {
    document.getElementById('view-search').classList.add('hidden');
    document.getElementById('view-detail').classList.remove('hidden');

    const animal = ANIMALS.find(a => a.id === order.animalId) || ANIMALS[0];

    // 顶部基本信息
    document.getElementById('detail-emoji').textContent = animal.emoji;
    document.getElementById('detail-name').textContent = order.customName;
    document.getElementById('detail-species').textContent = animal.species + ' · ' + animal.desc;
    document.getElementById('detail-age').textContent =
        Math.floor(randomBetween(animal.ageRange[0], animal.ageRange[1])) + ' 岁';
    document.getElementById('detail-size').textContent = animal.sizeRange[1];
    document.getElementById('detail-code').textContent = order.code;

    // 右侧领养信息
    document.getElementById('info-buyer').textContent = order.buyer.name;
    document.getElementById('info-date').textContent = formatDate(order.createdAt);
    document.getElementById('info-donate').textContent = '¥ ' + (order.total * 0.8).toFixed(2);
    const days = Math.max(1, Math.floor((Date.now() - order.createdAt) / (24 * 3600 * 1000)));
    document.getElementById('info-days').textContent = days + ' 天';
    document.getElementById('info-actions').textContent = Math.max(1, Math.floor(days / 7) + 2);

    // 实时位置:每 30 秒小幅刷新一次
    refreshLocation(animal, order);
    setInterval(() => refreshLocation(animal, order), 30000);

    // 移动地图坐标点(伪随机)
    setInterval(() => {
        const pin = document.getElementById('map-pin');
        if (!pin) return;
        pin.style.top = (30 + Math.random() * 40) + '%';
        pin.style.left = (30 + Math.random() * 40) + '%';
    }, 5000);

    // 保护日记
    renderDiary(animal, order);

    // 分享按钮:复制当前链接
    document.getElementById('share-btn').addEventListener('click', () => {
        const url = window.location.href;
        // 兼容更广的复制方案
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

    // 返回查询
    document.getElementById('back-search').addEventListener('click', () => {
        window.location.href = 'scan.html';
    });
}

// 刷新位置面板(每次调用都会有轻微变化,模拟实时跟踪)
function refreshLocation(animal, order) {
    const depth = randomBetween(animal.depthRange[0], animal.depthRange[1]);
    const lat = (parseFloat(order.location.lat) + (Math.random() - 0.5) * 0.1).toFixed(4);
    const lng = (parseFloat(order.location.lng) + (Math.random() - 0.5) * 0.1).toFixed(4);
    document.getElementById('loc-area').textContent = animal.area;
    document.getElementById('loc-depth').textContent = depth.toFixed(0) + ' 米';
    document.getElementById('loc-coords').textContent =
        '北纬 ' + lat + '° / 东经 ' + lng + '°';
    const now = new Date();
    document.getElementById('loc-updated').textContent =
        now.getHours().toString().padStart(2, '0') + ':' +
        now.getMinutes().toString().padStart(2, '0') + ':' +
        now.getSeconds().toString().padStart(2, '0');
}

// 渲染保护日记时间线
function renderDiary(animal, order) {
    // 日记内容池,根据动物习性自动生成
    const templates = [
        { icon: '🌅', title: '清晨巡护', content: '今天清晨,志愿者在 {area} 发现 {name} 正在进食,状态良好。' },
        { icon: '📡', title: '信号定位', content: '追踪标签传回最新位置,{name} 正在向更深海域迁徙,水深约 {depth}。' },
        { icon: '🏥', title: '健康检查', content: '本周完成例行健康监测,{name} 各项指标正常,体重稳定增长。' },
        { icon: '🌊', title: '环境改善', content: '在 {area} 海域完成了一次海洋垃圾清理行动,为 {name} 营造更好的栖息环境。' },
        { icon: '👥', title: '科普分享', content: '我们用 {name} 的故事举办了一场线下科普,有 60 多个小朋友参与。' },
        { icon: '🔔', title: '紧急救援', content: '附近渔船误捕,救助队及时介入,{name} 已安全放归。' },
        { icon: '🌙', title: '夜间观测', content: '夜潜小组记录到 {name} 与同伴的群体活动,这种社交行为令人欣慰。' }
    ];

    // 从领养日开始,生成最近 5 条日记
    const list = document.getElementById('diary-list');
    const entries = [];
    const baseTime = order.createdAt;
    const now = Date.now();
    const diaryCount = Math.min(5, Math.max(1, Math.floor((now - baseTime) / (24 * 3600 * 1000)) + 1));

    for (let i = 0; i < diaryCount; i++) {
        const t = templates[(order.code.length + i) % templates.length];
        const time = now - i * (24 * 3600 * 1000);
        entries.push({
            time,
            icon: t.icon,
            title: t.title,
            content: t.content
                .replace('{area}', animal.area)
                .replace('{name}', order.customName)
                .replace('{depth}', Math.floor(randomBetween(animal.depthRange[0], animal.depthRange[1])) + ' 米')
        });
    }

    list.innerHTML = entries.map(e => `
        <div class="diary-item">
            <div class="flex items-center gap-2 mb-1">
                <span class="text-xl">${e.icon}</span>
                <span class="font-bold text-ocean-900">${e.title}</span>
                <span class="text-xs text-gray-500 ml-auto">${formatDate(e.time)}</span>
            </div>
            <p class="text-sm text-gray-700 leading-relaxed pl-7">${e.content}</p>
        </div>
    `).join('');
}
