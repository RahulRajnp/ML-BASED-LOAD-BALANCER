# data_preprocessor.py
import pandas as pd

def preprocess_data(df):
    # Drop rows with missing values
    df = df.dropna()

    # Base features
    X = df[['cpu_usage', 'memory_usage', 'request_rate']].copy()

    # --- Feature Engineering ---
    X['cpu_memory_ratio'] = X['cpu_usage'] / (X['memory_usage'] + 1e-5)  # avoid divide by zero
    X['req_per_memory'] = X['request_rate'] / (X['memory_usage'] + 1e-5)
    X['cpu_req_interaction'] = X['cpu_usage'] * X['request_rate']

    # Target variable
    y = df['server_load']

    return X, y
