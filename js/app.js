const PLATFORM_RULES = {
    amazon: [
        { key: 'fileType', type: 'allowed', value: ['image/jpeg'], description: 'File type must be JPG' },
        { key: 'minWidth', type: 'min', value: 1000, description: 'Longest side must be at least 1000px' },
        { key: 'maxWidth', type: 'max', value: 10000, description: 'Longest side must not exceed 10000px' },
        { key: 'isBackgroundWhite', type: 'equals', value: true, description: 'Main images require a pure white background' }
    ],
    etsy: [
        { key: 'fileType', type: 'allowed', value: ['image/jpeg', 'image/png', 'image/gif'], description: 'File type must be JPG, PNG, or GIF' },
        { key: 'minWidth', type: 'min', value: 2000, description: 'Shortest side should be at least 2000px' },
    ],
    shopify: [
        { key: 'fileType', type: 'allowed', value: ['image/jpeg', 'image/png'], description: 'File type must be JPG or PNG' },
        { key: 'minWidth', type: 'min', value: 800, description: 'Image width must be at least 800px (2048px recommended)' },
        { key: 'maxWidth', type: 'max', value: 4472, description: 'Image width must not exceed 4472px' },
        { key: 'maxHeight', type: 'max', value: 4472, description: 'Image height must not exceed 4472px' },
        { key: 'fileSizeBytes', type: 'max', value: 20 * 1024 * 1024, description: 'File size must be under 20MB' },
    ]
};

document.addEventListener('DOMContentLoaded', () => {
    const appContainer = document.getElementById('app');
    if (!appContainer) {
        console.error("App container not found!");
        return;
    }
    console.log("Image Compliance Checker Initialized.");
    renderInitialUI();
});

function renderInitialUI() {
    const appContainer = document.getElementById('app');
    appContainer.innerHTML = `
        <div class="upload-container">
            <h2>1. Select Platform & Upload Image</h2>
            <select id="platform-select">
                <option value="amazon">Amazon</option>
                <option value="etsy">Etsy</option>
                <option value="shopify">Shopify</option>
            </select>
            <input type="file" id="image-upload" accept="image/jpeg, image/png">
        </div>
        <div class="results-container">
            <h2>2. Compliance Results</h2>
            <div id="image-preview"></div>
            <div id="results"></div>
        </div>
    `;
    
    document.getElementById('image-upload').addEventListener('change', handleImageUpload);
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) {
        return;
    }
    
    console.log(`Image selected: ${file.name}, size: ${file.size} bytes, type: ${file.type}`);

    const previewContainer = document.getElementById('image-preview');
    previewContainer.innerHTML = ''; // Clear previous preview

    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.onload = () => {
        console.log(`Image dimensions: ${img.naturalWidth}x${img.naturalHeight}`);
        URL.revokeObjectURL(img.src); // Free up memory
        analyzeImage(file, img); 
    };
    
    previewContainer.appendChild(img);
}

function analyzeImage(file, img) {
    const resultsContainer = document.getElementById('results');
    resultsContainer.innerHTML = 'Analyzing...';
    
    const analysis = {
        fileName: file.name,
        fileSizeBytes: file.size,
        fileType: file.type,
        width: img.naturalWidth,
        height: img.naturalHeight,
        isBackgroundWhite: false // Placeholder
    };

    console.log("Analysis results:", analysis);
    
    analysis.isBackgroundWhite = checkIsBackgroundWhite(img);

    const complianceResults = runComplianceCheck(analysis);
    displayAnalysisResults(analysis, complianceResults);
}

function runComplianceCheck(analysis) {
    const platform = document.getElementById('platform-select').value;
    const rules = PLATFORM_RULES[platform];
    if (!rules) {
        return [];
    }

    const results = rules.map(rule => {
        let pass = false;
        const longestSide = Math.max(analysis.width, analysis.height);
        const shortestSide = Math.min(analysis.width, analysis.height);

        switch(rule.key) {
            case 'fileType':
                pass = rule.value.includes(analysis.fileType);
                break;
            case 'minWidth':
                // Special handling for Amazon's "longest side" and Etsy's "shortest side"
                if (platform === 'amazon') pass = longestSide >= rule.value;
                else if (platform === 'etsy') pass = shortestSide >= rule.value;
                else pass = analysis.width >= rule.value;
                break;
            case 'maxWidth':
                if (platform === 'amazon') pass = longestSide <= rule.value;
                else pass = analysis.width <= rule.value;
                break;
            case 'maxHeight':
                 pass = analysis.height <= rule.value;
                 break;
            case 'isBackgroundWhite':
                pass = analysis.isBackgroundWhite === rule.value;
                break;
            case 'fileSizeBytes':
                pass = analysis.fileSizeBytes <= rule.value;
                break;
        }
        return { description: rule.description, pass };
    });

    return results;
}

function checkIsBackgroundWhite(img) {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);

        const checkPixel = (x, y) => {
            const pixelData = ctx.getImageData(x, y, 1, 1).data;
            return pixelData[0] === 255 && pixelData[1] === 255 && pixelData[2] === 255;
        };

        // Sample the four corners
        const corners = [
            checkPixel(0, 0), // Top-left
            checkPixel(canvas.width - 1, 0), // Top-right
            checkPixel(0, canvas.height - 1), // Bottom-left
            checkPixel(canvas.width - 1, canvas.height - 1) // Bottom-right
        ];

        return corners.every(isWhite => isWhite);
    } catch (e) {
        console.error("Could not check background color, possibly due to CORS on an external image. Defaulting to false.", e);
        return false;
    }
}

function displayAnalysisResults(analysis, complianceResults) {
    const resultsContainer = document.getElementById('results');
    const sizeKB = (analysis.fileSizeBytes / 1024).toFixed(2);

    const complianceHTML = complianceResults.map(result => {
        const icon = result.pass ? '✅' : '❌';
        return `<li>${icon} ${result.description}</li>`;
    }).join('');

    resultsContainer.innerHTML = `
        <h4>Image Properties</h4>
        <ul>
            <li><strong>Dimensions:</strong> ${analysis.width} x ${analysis.height} px</li>
            <li><strong>File Size:</strong> ${sizeKB} KB</li>
            <li><strong>File Type:</strong> ${analysis.fileType}</li>
            <li><strong>Pure White Background:</strong> ${analysis.isBackgroundWhite ? 'Yes' : 'No'}</li>
        </ul>
        <hr>
        <h4>Compliance Checklist</h4>
        <ul>${complianceHTML}</ul>
    `;
}
