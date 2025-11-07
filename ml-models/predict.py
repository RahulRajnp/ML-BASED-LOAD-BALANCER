import sys
import json
import joblib
import pandas as pd
from training.data_preprocessor import preprocess_data

def main():
    # Load final model
    model = joblib.load('models/final_model.joblib')

    # Read JSON input from Node.js
    input_json = sys.stdin.read()
    input_data = json.loads(input_json)

    # Convert to DataFrame (expects keys matching training features)
    df = pd.DataFrame([input_data])

    # Use the same preprocessing function
    X, _ = preprocess_data(df)

    # Predict
    prediction = model.predict(X)[0]

    # Return as JSON
    print(json.dumps({"prediction": prediction}))

if __name__ == "__main__":
    main()
