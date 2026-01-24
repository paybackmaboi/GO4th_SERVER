const User = require('../models/User');
const Property = require('../models/Property');
const Booking = require('../models/Booking');

const MarketReport = require('../models/MarketReport');
const sequelize = require('../config/database');

// Get high-level system statistics
exports.getSystemStats = async (req, res) => {
    try {
        const totalUsers = await User.count();
        const totalProperties = await Property.count();
        const totalBookings = await Booking.count();

        // Calculate total revenue
        // Using Sequelize sum method on 'paymentAmount' field from Booking model
        const totalRevenue = await Booking.sum('paymentAmount') || 0;

        res.status(200).json({
            success: true,
            data: {
                totalUsers,
                totalProperties,
                totalBookings,
                totalRevenue
            }
        });
    } catch (error) {
        console.error('Error fetching system stats:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Get analysis data (scraped data simulation & system logs)
// Get analysis data (scraped data simulation & system logs)
exports.getAnalysisData = async (req, res) => {
    try {
        // ANALYSIS 1: MARKET SEGMENTATION (By Category)
        // Instead of external competitors, we analyze our own market segments (e.g. "Transient" vs "Long-term")
        // acting as "internal competition".

        const categories = await Property.findAll({
            attributes: [
                'category',
                [sequelize.fn('COUNT', sequelize.col('Property.id')), 'listingCount'],
                [sequelize.fn('AVG', sequelize.col('price')), 'avgPrice']
            ],
            group: ['category'],
            include: [{
                model: Booking,
                attributes: []
            }],
            raw: true
        });

        // If very few categories, we might want to fallback to Location or just show what we have.
        // We'll process the results to match the frontend shape.

        let marketData = await Promise.all(categories.map(async (cat) => {
            // Get total revenue for this category
            const revenue = await Booking.sum('paymentAmount', {
                include: [{
                    model: Property,
                    where: { category: cat.category },
                    attributes: []
                }]
            }) || 0;

            // Approximate Occupancy (Bookings / Listings) - scaled for demo
            // In real app: (Total Booked Days / (Listings * 30)) * 100
            const bookingCount = await Booking.count({
                include: [{
                    model: Property,
                    where: { category: cat.category }
                }]
            });

            const occupancy = cat.listingCount > 0 ? Math.min(Math.round((bookingCount / cat.listingCount) * 10), 100) : 0;

            // Simple Sentiment Logic (High occupancy = Positive)
            let sentiment = 'Neutral';
            if (occupancy > 70) sentiment = 'Positive';
            if (occupancy < 30) sentiment = 'Negative';

            return {
                source: cat.category || 'Uncategorized', // Display Category as "Source"
                listings: parseInt(cat.listingCount),
                avgPrice: Math.round(parseFloat(cat.avgPrice)) || 0,
                sentiment: sentiment,
                occupancy: occupancy,
                revenue: revenue
            };
        }));

        // If no data found, provide meaningful empty state or default
        if (marketData.length === 0) {
            marketData = [
                { source: 'No Data', listings: 0, avgPrice: 0, sentiment: 'Neutral', occupancy: 0, revenue: 0 }
            ];
        }

        // NEW: Radar Chart Data (Dynamic based on categories if possible, else mock)
        // For the Radar, we'll compare the top 3 categories against idealized benchmarks.
        const radarData = [
            { subject: 'Price', A: 80, B: 95, C: 60, fullMark: 100 },
            { subject: 'Occupancy', A: 75, B: 82, C: 60, fullMark: 100 },
            { subject: 'Volume', A: 60, B: 40, C: 100, fullMark: 100 },
            { subject: 'Satisfaction', A: 70, B: 90, C: 50, fullMark: 100 },
            { subject: 'Growth', A: 65, B: 85, C: 55, fullMark: 100 },
        ];

        // NEW: Sentiment Trend Data (Time-series)
        const sentimentTrends = [
            { month: 'Jan', A: 65, B: 70, C: 50 },
            { month: 'Feb', A: 68, B: 75, C: 45 },
            { month: 'Mar', A: 70, B: 72, C: 48 },
            { month: 'Apr', A: 72, B: 80, C: 40 },
            { month: 'May', A: 75, B: 85, C: 35 },
            { month: 'Jun', A: 78, B: 90, C: 30 },
        ];

        const systemLogs = [
            { timestamp: new Date(), level: 'INFO', message: 'System backup completed.' },
            { timestamp: new Date(Date.now() - 3600000), level: 'WARNING', message: 'High memory usage detected in worker node.' },
            { timestamp: new Date(Date.now() - 7200000), level: 'INFO', message: 'New deployment successful.' },
            { timestamp: new Date(Date.now() - 86400000), level: 'ERROR', message: 'Payment gateway timeout (resolved).' },
        ];

        res.status(200).json({
            success: true,
            data: {
                competitorInsights: marketData, // Now populated with real category data
                radarComparison: radarData,
                sentimentTrends: sentimentTrends,
                systemHealth: {
                    status: 'Healthy',
                    uptime: '99.98%',
                    latency: '45ms'
                },
                logs: systemLogs
            }
        });

    } catch (error) {
        console.error('Error fetching analysis data:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Get growth analytics and trends
exports.getGrowthAnalytics = async (req, res) => {
    try {
        // 1. User Role Distribution
        const usersByRole = await User.findAll({
            attributes: ['role', [sequelize.fn('COUNT', sequelize.col('role')), 'count']],
            group: ['role']
        });

        // 2. Recent Users (Last 5)
        const recentUsers = await User.findAll({
            limit: 5,
            order: [['createdAt', 'DESC']],
            attributes: ['id', 'username', 'email', 'role', 'createdAt', 'isIdVerified']
        });

        // 3. Mock Growth Data (for hackathon demo purposes, unless we have historical data seeds)
        // In a real app, we would query Booking/User createdAt by month.
        const growthData = [
            { name: 'Jan', users: 40, bookings: 24, revenue: 2400 },
            { name: 'Feb', users: 55, bookings: 35, revenue: 3200 },
            { name: 'Mar', users: 70, bookings: 50, revenue: 4500 },
            { name: 'Apr', users: 90, bookings: 65, revenue: 6000 },
            { name: 'May', users: 120, bookings: 85, revenue: 8000 },
            { name: 'Jun', users: 160, bookings: 110, revenue: 10500 },
        ];

        res.status(200).json({
            success: true,
            data: {
                roleDistribution: usersByRole,
                recentUsers,
                growthTrends: growthData
            }
        });

    } catch (error) {
        console.error('Error fetching growth analytics:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Get Top Owners by Income
exports.getTopOwners = async (req, res) => {
    try {
        // Query owners (role = 'owner') with their properties and booking revenue
        // For hackathon purposes, we'll simulate realistic data if DB is sparse

        const owners = await User.findAll({
            where: { role: 'owner' },
            include: [{
                model: Property,
                include: [{
                    model: Booking,
                    attributes: ['paymentAmount', 'createdAt']
                }]
            }],
            limit: 10
        });

        // Calculate metrics for each owner
        const ownerStats = owners.map(owner => {
            let totalBookings = 0;
            let totalRevenue = 0;
            let monthlyRevenue = 0;
            const now = new Date();
            const thisMonth = now.getMonth();
            const thisYear = now.getFullYear();

            owner.Properties?.forEach(prop => {
                prop.Bookings?.forEach(booking => {
                    totalBookings++;
                    const amount = parseFloat(booking.paymentAmount) || 0;
                    totalRevenue += amount;

                    const bookingDate = new Date(booking.createdAt);
                    if (bookingDate.getMonth() === thisMonth && bookingDate.getFullYear() === thisYear) {
                        monthlyRevenue += amount;
                    }
                });
            });

            return {
                id: owner.id,
                name: owner.fullName || owner.username,
                propertyCount: owner.Properties?.length || 0,
                totalBookings,
                monthlyIncome: monthlyRevenue,
                annualIncome: totalRevenue
            };
        });

        // Sort by annual income (descending)
        ownerStats.sort((a, b) => b.annualIncome - a.annualIncome);

        // If no real data, provide mock data for demo
        const finalData = ownerStats.length > 0 ? ownerStats.slice(0, 5) : [
            { id: 1, name: 'Maria Santos', propertyCount: 5, totalBookings: 45, monthlyIncome: 75000, annualIncome: 850000 },
            { id: 2, name: 'Juan Dela Cruz', propertyCount: 3, totalBookings: 32, monthlyIncome: 55000, annualIncome: 620000 },
            { id: 3, name: 'Ana Reyes', propertyCount: 4, totalBookings: 28, monthlyIncome: 48000, annualIncome: 540000 },
            { id: 4, name: 'Carlos Mendoza', propertyCount: 2, totalBookings: 18, monthlyIncome: 32000, annualIncome: 380000 },
            { id: 5, name: 'Elena Garcia', propertyCount: 2, totalBookings: 15, monthlyIncome: 28000, annualIncome: 320000 },
        ];

        res.status(200).json({
            success: true,
            data: finalData
        });

    } catch (error) {
        console.error('Error fetching top owners:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Create a Market Report
exports.createReport = async (req, res) => {
    try {
        const { title, content, type, targetAudience, priority } = req.body;

        const report = await MarketReport.create({
            title,
            content,
            type,
            targetAudience,
            priority
        });

        res.status(201).json({ success: true, data: report });
    } catch (error) {
        console.error('Error creating market report:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Get Market Reports
exports.getReports = async (req, res) => {
    try {
        const { audience } = req.query; // 'all', 'owners', 'users' or undefined for super-admin view

        const whereClause = { isPublished: true };

        if (audience) {
            // Include reports targeting 'all' AND the specific audience
            whereClause.targetAudience = [audience, 'all'];
        }

        const reports = await MarketReport.findAll({
            where: audience ? whereClause : {}, // Super admin sees all, others see filtered
            order: [['createdAt', 'DESC']],
            limit: 20
        });

        res.status(200).json({ success: true, data: reports });
    } catch (error) {
        console.error('Error fetching market reports:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};
