-- 1. СТРУКТУРА БАЗЫ
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE emission_factors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scope VARCHAR(20) NOT NULL,
    category VARCHAR(100) NOT NULL,
    item_key VARCHAR(100) UNIQUE NOT NULL,
    unit VARCHAR(20) NOT NULL,
    energy_factor NUMERIC(15, 6) DEFAULT 1.0,
    co2_factor NUMERIC(15, 6) NOT NULL,
    ch4_factor NUMERIC(15, 6) DEFAULT 0,
    n2o_factor NUMERIC(15, 6) DEFAULT 0,
    gwp_ch4 INTEGER DEFAULT 28,
    gwp_n2o INTEGER DEFAULT 265,
    year INTEGER NOT NULL
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE calculations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    report_name VARCHAR(255),
    total_co2e NUMERIC(15, 4) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'draft',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE calculation_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    calculation_id UUID REFERENCES calculations(id) ON DELETE CASCADE,
    factor_id UUID REFERENCES emission_factors(id),
    user_input_value NUMERIC(15, 4) NOT NULL,
    calculated_co2e NUMERIC(15, 4) NOT NULL,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. НАПОЛНЕНИЕ ДАННЫМИ (КОЭФФИЦИЕНТЫ)

-- SCOPE 1
INSERT INTO emission_factors (scope, category, item_key, unit, energy_factor, co2_factor, ch4_factor, n2o_factor, year) VALUES 
('scope_1', 'stationary', 'natural_gas', 'm3', 0.03949, 57.65, 0.000947, 0.000094, 2023),
('scope_1', 'stationary', 'heating_oil', 'l', 0.0344, 74.1, 0.0028, 0.00056, 2023),
('scope_1', 'stationary', 'coal_hard', 't', 22.55, 94.6, 0.001, 0.0015, 2023),
('scope_1', 'fleet', 'petrol_fleet', 'l', 0.032, 74.1, 0.0028, 0.00056, 2023),
('scope_1', 'fleet', 'diesel_fleet', 'l', 0.035, 74.1, 0.0028, 0.00056, 2023),
('scope_1', 'generators', 'diesel_gen', 'l', 0.035, 74.1, 0.0028, 0.00056, 2023);

-- SCOPE 2
INSERT INTO emission_factors (scope, category, item_key, unit, energy_factor, co2_factor, ch4_factor, n2o_factor, year) VALUES 
('scope_2', 'energy', 'electricity', 'kWh', 0.0036, 74.1, 0.0028, 0.00056, 2023),
('scope_2', 'energy', 'district_heating', 'GJ', 1.0, 94.6, 0.001, 0.0015, 2023);

-- SCOPE 3
INSERT INTO emission_factors (scope, category, item_key, unit, energy_factor, co2_factor, ch4_factor, n2o_factor, year) VALUES 
('scope_3', 'supply', 'water_supply', 'm3', 1.0, 0.149, 0, 0, 2023),
('scope_3', 'supply', 'paper_eco', 'kg', 1.0, 0.739, 0, 0, 2023),
('scope_3', 'supply', 'paper_standard', 'kg', 1.0, 0.919, 0, 0, 2023),
('scope_3', 'waste', 'wastewater', 'm3', 1.0, 0.272, 0, 0, 2023),
('scope_3', 'waste', 'waste_paper', 'kg', 1.0, 0.021, 0, 0, 2023),
('scope_3', 'waste', 'waste_electronics', 'kg', 1.0, 0.021, 0, 0, 2023),
('scope_3', 'travel', 'flight_short', 'km', 1.0, 0.150, 0.0001, 0.0001, 2023),
('scope_3', 'travel', 'flight_long', 'km', 1.0, 0.120, 0.00005, 0.00005, 2023),
('scope_3', 'travel', 'train', 'km', 1.0, 0.028, 0, 0, 2023);

-- ХЛАДАГЕНТЫ (Scope 1)
INSERT INTO emission_factors (scope, category, item_key, unit, co2_factor, year) VALUES 
('scope_1', 'refrigerants', 'ref_r407c', 'kg', 1624, 2023),
('scope_1', 'refrigerants', 'ref_r32', 'kg', 677, 2023),
('scope_1', 'refrigerants', 'ref_r410a', 'kg', 1924, 2023);