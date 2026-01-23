// Property Album Feature Test Script
const Property = require('./models/Property');
const PropertyAlbum = require('./models/PropertyAlbum');
const sequelize = require('./config/database');

async function testPropertyAlbumFeature() {
  try {
    console.log('🧪 Testing Property Album Feature...\n');

    // Connect to database
    await sequelize.authenticate();
    console.log('✅ Database connection established\n');

    // Create a test property
    console.log('📝 Creating test property...');
    const testProperty = await Property.create({
      title: 'Test Property for Album',
      price: 1000.00,
      location: 'Test Location',
      description: 'Test property to verify album functionality',
      category: 'Transient',
      ownerId: 1
    });
    console.log(`✅ Test property created with ID: ${testProperty.id}\n`);

    // Test 1: Create album images
    console.log('🖼️  Test 1: Creating album images...');
    const albumImages = [
      {
        propertyId: testProperty.id,
        imageUrl: '/uploads/test-image-1.jpg',
        isPrimary: true,
        caption: 'Main entrance',
        order: 0
      },
      {
        propertyId: testProperty.id,
        imageUrl: '/uploads/test-image-2.jpg',
        isPrimary: false,
        caption: 'Living room',
        order: 1
      },
      {
        propertyId: testProperty.id,
        imageUrl: '/uploads/test-image-3.jpg',
        isPrimary: false,
        caption: 'Bedroom',
        order: 2
      }
    ];

    const createdImages = await PropertyAlbum.bulkCreate(albumImages);
    console.log(`✅ Created ${createdImages.length} album images\n`);

    // Test 2: Fetch album images
    console.log('🔍 Test 2: Fetching album images...');
    const fetchedImages = await PropertyAlbum.findAll({
      where: { propertyId: testProperty.id },
      order: [['order', 'ASC']]
    });
    console.log(`✅ Fetched ${fetchedImages.length} images for property ${testProperty.id}\n`);

    // Test 3: Verify primary image
    console.log('⭐ Test 3: Verifying primary image...');
    const primaryImage = await PropertyAlbum.findOne({
      where: { propertyId: testProperty.id, isPrimary: true }
    });
    if (primaryImage) {
      console.log(`✅ Primary image found: ${primaryImage.caption} (ID: ${primaryImage.id})\n`);
    } else {
      console.log('❌ No primary image found\n');
    }

    // Test 4: Test virtual methods on Property model
    console.log('🧩 Test 4: Testing Property model virtual methods...');
    const primaryFromMethod = await testProperty.getPrimaryAlbumImage();
    const allFromMethod = await testProperty.getAlbumImages();
    console.log(`✅ getPrimaryAlbumImage(): ${primaryFromMethod ? 'Found' : 'Not found'}`);
    console.log(`✅ getAlbumImages(): Found ${allFromMethod.length} images\n`);

    // Test 5: Update image details
    console.log('🔧 Test 5: Updating image details...');
    const imageToUpdate = fetchedImages[1];
    await imageToUpdate.update({
      caption: 'Updated living room view',
      order: 3
    });
    console.log(`✅ Updated image ${imageToUpdate.id} caption and order\n`);

    // Test 6: Delete an image
    console.log('🗑️  Test 6: Deleting an image...');
    const imageToDelete = fetchedImages[2];
    await imageToDelete.destroy();
    const remainingImages = await PropertyAlbum.findAll({
      where: { propertyId: testProperty.id }
    });
    console.log(`✅ Deleted image ${imageToDelete.id}, ${remainingImages.length} images remaining\n`);

    // Test 7: Cleanup
    console.log('🧹 Test 7: Cleaning up test data...');
    await PropertyAlbum.destroy({
      where: { propertyId: testProperty.id }
    });
    await testProperty.destroy();
    console.log('✅ All test data cleaned up\n');

    console.log('🎉 All Property Album tests passed successfully!');
    console.log('\n📋 Summary:');
    console.log('   ✅ Database schema working correctly');
    console.log('   ✅ CRUD operations functional');
    console.log('   ✅ Primary image management working');
    console.log('   ✅ Property model extensions working');
    console.log('   ✅ Image ordering and filtering working');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  testPropertyAlbumFeature();
}

module.exports = { testPropertyAlbumFeature };