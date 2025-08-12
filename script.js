$(document).ready(function() {
    // Global variables
    let allProducts = [];
    let filteredProducts = [];
    let allCategories = [];
    let currentPage = 1;
    const itemsPerPage = 12;
    let isLoading = false;
    let currentCategory = null;
    let searchQuery = '';

    // API endpoints
    const API_BASE = 'https://api.escuelajs.co/api/v1';
    const ENDPOINTS = {
        products: `${API_BASE}/products`,
        categories: `${API_BASE}/categories`,
        users: `${API_BASE}/users`
    };

    // Initialize app
    init();

    function init() {
        loadProducts();
        loadCategories();
        bindEvents();
        setActiveNav('products');
    }

    // Event bindings
    function bindEvents() {
        // Navigation
        $('.nav-btn').on('click', function() {
            const page = $(this).data('page');
            showPage(page);
            setActiveNav(page);
        });

        // Search functionality
        $('#search-input').on('input keyup', function() {
            searchQuery = $(this).val().toLowerCase().trim();
            updateSearchClearButton();
            filterAndDisplayProducts();
        });

        $('#search-clear').on('click', function() {
            $('#search-input').val('');
            searchQuery = '';
            updateSearchClearButton();
            filterAndDisplayProducts();
            $('#search-input').focus();
        });

        // Load more button
        $('#load-more-btn').on('click', function() {
            loadMoreProducts();
        });

        // Retry buttons
        $('#retry-btn').on('click', function() {
            loadProducts();
        });

        $('#users-retry').on('click', function() {
            loadUsers();
        });

        // Modal functionality
        $('#modal-close').on('click', closeModal);
        $('#product-modal').on('click', function(e) {
            if (e.target === this) {
                closeModal();
            }
        });

        // Keyboard navigation
        $(document).on('keydown', function(e) {
            if (e.key === 'Escape') {
                closeModal();
            }
        });
    }

    // API functions
    async function fetchData(url, retries = 3) {
        for (let i = 0; i < retries; i++) {
            try {
                const response = await fetch(url);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return await response.json();
            } catch (error) {
                console.error(`Fetch attempt ${i + 1} failed:`, error);
                if (i === retries - 1) throw error;
                await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
            }
        }
    }

    async function loadProducts() {
        if (isLoading) return;
        
        isLoading = true;
        showLoadingState();
        hideErrorState();

        try {
            allProducts = await fetchData(ENDPOINTS.products);
            filteredProducts = [...allProducts];
            currentPage = 1;
            displayProducts();
            updateResultsInfo();
            showLoadMoreButton();
        } catch (error) {
            console.error('Error loading products:', error);
            showErrorState();
        } finally {
            isLoading = false;
        }
    }

    async function loadCategories() {
        try {
            allCategories = await fetchData(ENDPOINTS.categories);
            displayCategories();
        } catch (error) {
            console.error('Error loading categories:', error);
            $('#categories-list').html('<p class="error-text">Failed to load categories</p>');
        }
    }

    async function loadUsers() {
        showUsersLoading();
        hideUsersError();

        try {
            const users = await fetchData(ENDPOINTS.users);
            displayUsers(users);
        } catch (error) {
            console.error('Error loading users:', error);
            showUsersError();
        }
    }

    async function loadProductDetail(productId) {
        try {
            const product = await fetchData(`${ENDPOINTS.products}/${productId}`);
            displayProductDetail(product);
        } catch (error) {
            console.error('Error loading product detail:', error);
            $('#product-detail').html('<div class="error-message"><p>Failed to load product details</p></div>');
        }
    }

    // Display functions
    function displayProducts() {
        const startIndex = 0;
        const endIndex = currentPage * itemsPerPage;
        const productsToShow = filteredProducts.slice(startIndex, endIndex);

        console.log('Displaying products:', productsToShow.length, 'of', filteredProducts.length);
        if (productsToShow.length === 0 && !isLoading) {
            const noResultsMessage = searchQuery ? 
                `No products found for "${searchQuery}"` : 
                'No products found';
            $('#products-grid').html(`
                <div class="no-results">
                    <h3>${noResultsMessage}</h3>
                    <p>Try adjusting your search or filter criteria</p>
                </div>
            `);
            return;
        }

        const productsHtml = productsToShow.map(product => createProductCard(product)).join('');
        $('#products-grid').html(productsHtml);

        // Bind click events to product cards
        $('.product-card').on('click', function() {
            const productId = $(this).data('id');
            openProductModal(productId);
        });
    }

    function createProductCard(product) {
        const imageUrl = product.images && product.images.length > 0 
            ? product.images[0] 
            : 'https://via.placeholder.com/280x200/333333/ffffff?text=No+Image';

        return `
            <div class="product-card" data-id="${product.id}">
                <img src="${imageUrl}" alt="${escapeHtml(product.title)}" class="product-image">
                <div class="product-info">
                    <div class="product-category">${escapeHtml(product.category?.name || 'Unknown')}</div>
                    <h3 class="product-title">${escapeHtml(product.title)}</h3>
                    <div class="product-price">$${product.price}</div>
                </div>
            </div>
        `;
    }

    function displayCategories() {
        if (allCategories.length === 0) {
            $('#categories-list').html('<p class="error-text">No categories available</p>');
            return;
        }

        const categoryCounts = getCategoryCounts();
        
        let categoriesHtml = `
            <div class="category-item ${currentCategory === null ? 'active' : ''}" data-id="all">
                <span>All Categories</span>
                <span class="category-count">${allProducts.length}</span>
            </div>
        `;

        categoriesHtml += allCategories.map(category => {
            const count = categoryCounts[category.id] || 0;
            const isActive = currentCategory === category.id ? 'active' : '';
            
            return `
                <div class="category-item ${isActive}" data-id="${category.id}">
                    <span>${escapeHtml(category.name)}</span>
                    <span class="category-count">${count}</span>
                </div>
            `;
        }).join('');

        $('#categories-list').html(categoriesHtml);

        // Bind category click events
        $('.category-item').on('click', function() {
            const categoryId = $(this).data('id');
            selectCategory(categoryId);
        });
    }

    function displayProductDetail(product) {
        const imageUrl = product.images && product.images.length > 0 
            ? product.images[0] 
            : 'https://via.placeholder.com/280x200/333333/ffffff?text=No+Image';

        const detailHtml = `
            <div class="product-detail-image-container">
                <img src="${imageUrl}" alt="${escapeHtml(product.title)}" class="product-detail-image">
            </div>
            <div class="product-detail-info">
                <h2>${escapeHtml(product.title)}</h2>
                <div class="product-category">${escapeHtml(product.category?.name || 'Unknown Category')}</div>
                <div class="product-price">$${product.price}</div>
                <div class="product-description">
                    ${escapeHtml(product.description || 'No description available.')}
                </div>
            </div>
        `;

        $('#product-detail').html(detailHtml);
    }

    function displayUsers(users) {
        if (users.length === 0) {
            $('#users-grid').html('<div class="no-results"><h3>No users found</h3></div>');
            return;
        }

        const usersHtml = users.map(user => createUserCard(user)).join('');
        $('#users-grid').html(usersHtml);
    }

    function createUserCard(user) {
        // Simplified user avatar - just use initials
        const userInitials = user.name 
            ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
            : 'U';

        return `
            <div class="user-card">
                <div class="user-avatar">
                    ${userInitials}
                </div>
                <h3 class="user-name">${escapeHtml(user.name || 'Unknown User')}</h3>
                <p class="user-email">${escapeHtml(user.email || 'No email provided')}</p>
            </div>
        `;
    }

    // Filter and search functions
    function filterAndDisplayProducts() {
        console.log('Filtering products with search:', searchQuery, 'category:', currentCategory);
        
        filteredProducts = allProducts.filter(product => {
            const matchesCategory = currentCategory === null || product.category?.id === currentCategory;
            const matchesSearch = searchQuery === '' || 
                (product.title && product.title.toLowerCase().includes(searchQuery));
            
            console.log('Product:', product.title, 'matches search:', matchesSearch, 'matches category:', matchesCategory);
            return matchesCategory && matchesSearch;
        });

        console.log('Filtered products count:', filteredProducts.length);
        currentPage = 1;
        displayProducts();
        updateResultsInfo();
        updateLoadMoreButton();
    }

    function selectCategory(categoryId) {
        currentCategory = categoryId === 'all' ? null : parseInt(categoryId);
        
        // Update active category visual state
        $('.category-item').removeClass('active');
        $(`.category-item[data-id="${categoryId}"]`).addClass('active');
        
        filterAndDisplayProducts();
    }

    function getCategoryCounts() {
        const counts = {};
        allProducts.forEach(product => {
            const categoryId = product.category?.id;
            if (categoryId) {
                counts[categoryId] = (counts[categoryId] || 0) + 1;
            }
        });
        return counts;
    }

    // Pagination functions
    function loadMoreProducts() {
        if (isLoading) return;

        const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
        if (currentPage >= totalPages) return;

        isLoading = true;
        showLoadMoreSpinner();
        
        setTimeout(() => {
            currentPage++;
            displayProducts();
            updateLoadMoreButton();
            isLoading = false;
        }, 500); // Simulate loading delay
    }

    function updateLoadMoreButton() {
        const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
        const hasMore = currentPage < totalPages;
        
        if (hasMore && filteredProducts.length > 0) {
            $('#load-more-btn').show();
        } else {
            $('#load-more-btn').hide();
        }
        hideLoadMoreSpinner();
    }

    function showLoadMoreButton() {
        updateLoadMoreButton();
    }

    // Modal functions
    function openProductModal(productId) {
        $('#product-modal').show();
        $('#product-detail').html('<div class="loading-spinner"></div>');
        loadProductDetail(productId);
        $('body').css('overflow', 'hidden');
    }

    function closeModal() {
        $('#product-modal').hide();
        $('body').css('overflow', 'auto');
    }

    // Navigation functions
    function showPage(pageId) {
        $('.page').hide();
        $(`#${pageId}-page`).show();
        
        if (pageId === 'users') {
            loadUsers();
        }
    }

    function setActiveNav(pageId) {
        $('.nav-btn').removeClass('active');
        $(`.nav-btn[data-page="${pageId}"]`).addClass('active');
    }

    // Loading and error state functions
    function showLoadingState() {
        $('.loading-skeleton').show();
        $('#load-more-btn').hide();
    }

    function hideLoadingState() {
        $('.loading-skeleton').hide();
    }

    function showErrorState() {
        hideLoadingState();
        $('#error-message').show();
        $('#products-grid').hide();
    }

    function hideErrorState() {
        $('#error-message').hide();
        $('#products-grid').show();
    }

    function showLoadMoreSpinner() {
        $('#load-more-btn').hide();
        $('#load-more-spinner').show();
    }

    function hideLoadMoreSpinner() {
        $('#load-more-spinner').hide();
    }

    function showUsersLoading() {
        $('#users-grid .loading-skeleton').show();
    }

    function showUsersError() {
        $('#users-grid').html('');
        $('#users-error').show();
    }

    function hideUsersError() {
        $('#users-error').hide();
    }

    function updateResultsInfo() {
        const total = filteredProducts.length;
        const showing = Math.min(currentPage * itemsPerPage, total);
        
        let infoText = `Showing ${showing} of ${total} products`;
        
        if (searchQuery) {
            infoText += ` matching "${searchQuery}"`;
        }
        
        if (currentCategory !== null) {
            const categoryName = allCategories.find(cat => cat.id === currentCategory)?.name || 'Unknown';
            infoText += ` in ${categoryName}`;
        }
        
        $('#results-info').text(infoText);
    }

    function updateSearchClearButton() {
        const inputValue = $('#search-input').val();
        if (inputValue && inputValue.length > 0) {
            $('#search-clear').show();
        } else {
            $('#search-clear').hide();
        }
    }

    function escapeHtml(text) {
        if (!text) return '';
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

});