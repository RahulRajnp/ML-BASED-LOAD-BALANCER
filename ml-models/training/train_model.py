import joblib
import pandas as pd
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import train_test_split
from data_preprocessor import preprocess_data
from sklearn.metrics import mean_squared_error

def main():
    # Load data
    df = pd.read_csv('data/training_data.csv')
    print("Data loaded successfully.")

    # Preprocess data
    X, y = preprocess_data(df)
    print("Data preprocessing completed.")

    # Split into training and test sets
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # Initialize the model
    model = DecisionTreeRegressor()

    # Train the model
    model.fit(X_train, y_train)
    print("Model training completed.")

    print(f"Training samples: {len(X_train)}, Test samples: {len(X_test)}")


    # Evaluate the model
    predictions = model.predict(X_test)
    mse = mean_squared_error(y_test, predictions)
    print(f"Mean Squared Error on test set: {mse}")

    # Save model using joblib
    joblib.dump(model, 'models/model_weights.joblib')
    print("Model saved to models/model_weights.joblib")

if __name__ == "__main__":
    main()
