import { test } from '@playwright/test';
import { LoginPage } from '../../pages/sauce-demo/login.page.js';
import { InventoryPage } from '../../pages/sauce-demo/inventory.page.js';
import { InventoryValidation } from '../../validations/sauce-demo/inventory.validation.js';
import { ProductDetailsValidation } from '../../validations/sauce-demo/product-details.validation.js';
import { products } from '../../data/sauce-demo/inventory.data.js';

test.describe('SauceDemo - Inventory', () => {
    let loginPage;
    let inventoryPage;

    let inventoryValidation;
    let productDetailsValidation;

    const productName =
        products.backpack.name;

    test.beforeAll(async () => {

        console.log(
            '======================================='
        );

        console.log(
            'Starting Sauce Demo Inventory Module Tests'
        );

        console.log(
            '======================================='
        );

    });

    test.beforeEach(async ({ page }) => {

        loginPage = new LoginPage(page);
        inventoryPage = new InventoryPage(page);

        inventoryValidation = new InventoryValidation(page);
        productDetailsValidation = new ProductDetailsValidation(page);

        await loginPage.navigateToLogin();

    });

    test('SD-007 SD-008 View Inventory and Validate Product Information', 
    {
        tag: ['@smoke', '@regression', '@e2e', '@inventory', '@positive', '@sauce-demo']
    },
    async () => {

        await loginPage.loginAsStandardUser();

        await inventoryValidation.validateInventoryPageDisplayed();

        await inventoryValidation.validateProductsExist();

        const product =
            inventoryPage.getProduct(
                productName
            );

        await inventoryValidation.validateProductInformationDisplayed(
            product
        );
    });

    test('SD-009 Open Product Details', 
    {
        tag: ['@regression', '@e2e', '@inventory', '@positive', '@sauce-demo']
    },
    async () => {

        await loginPage.loginAsStandardUser();

        await inventoryPage.openProduct(
            productName
        );

        await productDetailsValidation.validateProductDetailsDisplayed();
    });

    test('SD-010 Validate Product Detail Information', 
    {
        tag: ['@regression', '@e2e', '@inventory', '@positive', '@sauce-demo']
    },
    async () => {

        await loginPage.loginAsStandardUser();

        const expectedProduct =
            await inventoryPage.getProductData(
                productName
            );

        await inventoryPage.openProduct(
            productName
        );

        await productDetailsValidation.validateProductInformation(
            expectedProduct
        );
    });

    // ---------- Test Execution Diagnostics ----------

    test.afterEach(async ({ page }, testInfo) => {

        console.log(
            `Finished: ${testInfo.title}`
        );

        console.log(
            `Status: ${testInfo.status}`
        );

        // ---------- Public Reporting Attachment Protection ----------

        if (
            process.env.QA_PUBLIC_REPORTING !== 'true' &&
            testInfo.status !== testInfo.expectedStatus &&
            !page.isClosed()
        ) {

            await page.screenshot({

                path:
                    testInfo.outputPath(
                        'failure-screenshot.png'
                    ),

                fullPage: true

            });

        }

    });

    test.afterAll(async () => {

        console.log(
            '======================================='
        );

        console.log(
            'Inventory Suite Completed'
        );

        console.log(
            '======================================='
        );

    });
});